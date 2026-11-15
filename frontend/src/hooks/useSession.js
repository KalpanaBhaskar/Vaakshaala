/**
 * WebSocket state machine for tutor sessions and the Gnani TTS SSE stream.
 */

import { useCallback, useEffect, useRef } from 'react';
import { createWavBlob, TtsSseParser } from '../utils/ttsSse';

const WS_URL =
  import.meta.env.VITE_WS_URL ||
  `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}/ws/session`;

export function useSession({
  initPayload,
  onCaption,
  onExplanation,
  onAudioStart,
  onAudioEnd,
  onAudioReady,
  onStateChange,
  onConnectionChange,
  onError,
  audioElRef,
}) {
  const wsRef = useRef(null);
  const stateRef = useRef('IDLE');
  const ttsParserRef = useRef(null);
  const audioPcmChunksRef = useRef([]);
  const audioFormatRef = useRef(null);
  const audioObjectUrlRef = useRef(null);

  const setState = useCallback((next) => {
    stateRef.current = next;
    onStateChange?.(next);
  }, [onStateChange]);

  const finishAudio = useCallback(() => {
    const parser = ttsParserRef.current;
    ttsParserRef.current = null;
    parser?.finish();

    if (!audioPcmChunksRef.current.length) {
      setState('IDLE');
      onError?.(new Error('The TTS stream completed without audio data.'));
      onAudioEnd?.();
      return;
    }

    const audio = audioElRef.current;
    if (!audio) {
      setState('IDLE');
      onError?.(new Error('The audio player is not available.'));
      onAudioEnd?.();
      return;
    }

    try {
      const blob = createWavBlob(audioPcmChunksRef.current, audioFormatRef.current);
      if (audioObjectUrlRef.current) {
        URL.revokeObjectURL(audioObjectUrlRef.current);
      }

      const url = URL.createObjectURL(blob);
      audioObjectUrlRef.current = url;
      audio.src = url;
      audio.currentTime = 0;
      onAudioReady?.();

      const cleanupListeners = () => {
        audio.removeEventListener('ended', onEnded);
        audio.removeEventListener('error', onPlaybackError);
      };
      const onEnded = () => {
        cleanupListeners();
        setState('IDLE');
        onAudioEnd?.();
      };
      const onPlaybackError = () => {
        cleanupListeners();
        setState('IDLE');
        onError?.(new Error('The browser could not decode the TTS audio.'));
      };

      audio.addEventListener('ended', onEnded);
      audio.addEventListener('error', onPlaybackError);
      const playPromise = audio.play();
      if (playPromise?.catch) {
        playPromise.catch((error) => {
          cleanupListeners();
          setState('IDLE');
          onError?.(new Error(`Audio playback failed: ${error.message}`));
        });
      }
    } catch (error) {
      setState('IDLE');
      onError?.(error instanceof Error ? error : new Error(String(error)));
      onAudioEnd?.();
    }
  }, [audioElRef, onAudioEnd, onAudioReady, onError, setState]);

  const connect = useCallback(() => {
    const existing = wsRef.current;
    if (existing && (
      existing.readyState === WebSocket.CONNECTING ||
      existing.readyState === WebSocket.OPEN
    )) {
      return;
    }

    onConnectionChange?.('connecting');
    let ws;
    try {
      ws = new WebSocket(WS_URL);
    } catch (error) {
      onConnectionChange?.('error');
      onError?.(error instanceof Error ? error : new Error(String(error)));
      return;
    }

    wsRef.current = ws;
    ws.binaryType = 'arraybuffer';

    ws.onopen = () => {
      if (wsRef.current !== ws) return;
      onConnectionChange?.('initializing');
      if (initPayload) ws.send(JSON.stringify(initPayload));
    };

    ws.onmessage = (event) => {
      if (wsRef.current !== ws) return;

      if (event.data instanceof ArrayBuffer) {
        if (!ttsParserRef.current) {
          onError?.(new Error('Received TTS audio outside an audio response.'));
          return;
        }
        ttsParserRef.current.push(new Uint8Array(event.data));
        return;
      }

      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        onError?.(new Error('Received an invalid message from the tutor server.'));
        return;
      }

      switch (message.type) {
        case 'ready':
          onConnectionChange?.('ready');
          break;
        case 'caption':
          setState('TRANSCRIBING');
          onCaption?.(message.text, message.lang);
          break;
        case 'explanation':
          setState('THINKING');
          onExplanation?.(message.text, message.mode, message.lang);
          break;
        case 'audio_start':
          audioPcmChunksRef.current = [];
          audioFormatRef.current = null;
          ttsParserRef.current = new TtsSseParser(
            ({ pcm, format }) => {
              audioPcmChunksRef.current.push(pcm);
              audioFormatRef.current ||= format;
            },
            onError,
          );
          setState('SPEAKING');
          onAudioStart?.();
          break;
        case 'audio_end':
          finishAudio();
          break;
        case 'error':
          onError?.(new Error(message.message || 'The tutor server returned an error.'));
          break;
        default:
          break;
      }
    };

    ws.onerror = () => {
      if (wsRef.current !== ws) return;
      onConnectionChange?.('error');
      onError?.(new Error('Could not connect to the tutor WebSocket.'));
    };

    ws.onclose = () => {
      if (wsRef.current !== ws) return;
      wsRef.current = null;
      onConnectionChange?.('disconnected');
      setState('IDLE');
    };
  }, [
    finishAudio,
    initPayload,
    onAudioStart,
    onCaption,
    onConnectionChange,
    onError,
    onExplanation,
    setState,
  ]);

  const sendAudio = useCallback((chunk) => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(chunk);
    return true;
  }, []);

  const close = useCallback(() => {
    const ws = wsRef.current;
    wsRef.current = null;
    if (ws && ws.readyState < WebSocket.CLOSING) ws.close();
    ttsParserRef.current = null;
  }, []);

  useEffect(() => () => {
    if (audioObjectUrlRef.current) {
      URL.revokeObjectURL(audioObjectUrlRef.current);
    }
  }, []);

  return { connect, sendAudio, close, state: () => stateRef.current };
}
