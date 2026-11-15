/**
 * Captures microphone audio as 16 kHz, mono, signed 16-bit PCM frames.
 */

import { useCallback, useRef } from 'react';
import { createTrailingSilenceFrames } from '../utils/audioFrames';

const TARGET_SAMPLE_RATE = 16000;
const FRAME_BYTES = 1024;
const FRAME_SAMPLES = 512;

export function useAudioCapture({ onFrame, onError, onStart, onStop }) {
  const audioCtxRef = useRef(null);
  const sourceRef = useRef(null);
  const processorRef = useRef(null);
  const streamRef = useRef(null);
  const byteBufRef = useRef(new Uint8Array(0));
  const activeRef = useRef(false);
  const startPendingRef = useRef(false);
  const generationRef = useRef(0);
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;

  const toInt16LE = useCallback((float32, sourceRate) => {
    let samples = float32;
    if (sourceRate !== TARGET_SAMPLE_RATE) {
      const ratio = sourceRate / TARGET_SAMPLE_RATE;
      const outLen = Math.max(1, Math.floor(float32.length / ratio));
      const downsampled = new Float32Array(outLen);
      for (let index = 0; index < outLen; index += 1) {
        downsampled[index] = float32[Math.floor(index * ratio)];
      }
      samples = downsampled;
    }

    const bytes = new Uint8Array(samples.length * 2);
    const view = new DataView(bytes.buffer);
    for (let index = 0; index < samples.length; index += 1) {
      const sample = Math.max(-1, Math.min(1, samples[index]));
      view.setInt16(index * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    }
    return bytes;
  }, []);

  const flushFrames = useCallback(() => {
    const send = onFrameRef.current;
    if (!send) return;

    while (byteBufRef.current.length >= FRAME_BYTES) {
      send(byteBufRef.current.slice(0, FRAME_BYTES));
      byteBufRef.current = byteBufRef.current.slice(FRAME_BYTES);
    }
  }, []);

  const start = useCallback(async () => {
    if (activeRef.current || startPendingRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      onError?.(new Error('This browser does not support microphone capture.'));
      return;
    }

    const generation = generationRef.current + 1;
    generationRef.current = generation;
    startPendingRef.current = true;

    let stream;
    let audioCtx;
    let source;
    let processor;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (generation !== generationRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) {
        stream.getTracks().forEach((track) => track.stop());
        throw new Error('This browser does not support audio capture.');
      }

      audioCtx = new AudioCtor();
      source = audioCtx.createMediaStreamSource(stream);
      processor = audioCtx.createScriptProcessor(FRAME_SAMPLES, 1, 1);

      streamRef.current = stream;
      audioCtxRef.current = audioCtx;
      sourceRef.current = source;
      processorRef.current = processor;
      byteBufRef.current = new Uint8Array(0);

      processor.onaudioprocess = (event) => {
        if (!activeRef.current) return;
        const pcm = toInt16LE(event.inputBuffer.getChannelData(0), audioCtx.sampleRate);
        const combined = new Uint8Array(byteBufRef.current.length + pcm.length);
        combined.set(byteBufRef.current);
        combined.set(pcm, byteBufRef.current.length);
        byteBufRef.current = combined;
        flushFrames();
      };

      processor.connect(audioCtx.destination);
      source.connect(processor);
      await audioCtx.resume();
      if (generation !== generationRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      activeRef.current = true;
      onStart?.();
    } catch (error) {
      if (generation === generationRef.current) {
        if (processor) {
          processor.onaudioprocess = null;
          processor.disconnect();
        }
        source?.disconnect();
        if (audioCtx && audioCtx.state !== 'closed') {
          audioCtx.close().catch((closeError) => {
            onError?.(new Error(`Could not close audio capture: ${closeError.message}`));
          });
        }
        stream?.getTracks().forEach((track) => track.stop());
        processorRef.current = null;
        sourceRef.current = null;
        audioCtxRef.current = null;
        streamRef.current = null;
        onError?.(error instanceof Error ? error : new Error(String(error)));
      }
    } finally {
      if (generation === generationRef.current) startPendingRef.current = false;
    }
  }, [flushFrames, onError, onStart, toInt16LE]);

  const stop = useCallback(() => {
    generationRef.current += 1;
    const wasActive = activeRef.current;
    const wasPending = startPendingRef.current;
    activeRef.current = false;
    startPendingRef.current = false;

    if (processorRef.current) {
      processorRef.current.onaudioprocess = null;
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (sourceRef.current) {
      sourceRef.current.disconnect();
      sourceRef.current = null;
    }
    if (audioCtxRef.current) {
      const audioCtx = audioCtxRef.current;
      audioCtxRef.current = null;
      if (audioCtx.state !== 'closed') {
        audioCtx.close().catch((error) => {
          onError?.(new Error(`Could not close audio capture: ${error.message}`));
        });
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }

    if (wasActive) {
      const send = onFrameRef.current;
      if (send) {
        if (byteBufRef.current.length > 0) {
          const finalFrame = new Uint8Array(FRAME_BYTES);
          finalFrame.set(byteBufRef.current);
          send(finalFrame);
        }
        createTrailingSilenceFrames().forEach(send);
      }
      byteBufRef.current = new Uint8Array(0);
    }

    if (wasActive || wasPending) onStop?.();
  }, [onError, onStop]);

  return { start, stop };
}
