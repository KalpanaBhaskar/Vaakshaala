/**
 * SessionView.jsx
 * Main tutor screen — three horizontal zones:
 *   HEADER: subject · grade · language badge
 *   TRANSCRIPT ZONE (top 40%): LiveCaption — partial transcript as student speaks
 *   RESPONSE ZONE (middle 40%): ResponseCard — tutor's last response
 *   MIC BUTTON ZONE (bottom 20%): hold-to-speak MicButton
 *
 * Orchestrates useSession (WebSocket + MediaSource playback) and
 * useAudioCapture (mic → PCM frames → WebSocket via onFrame callback).
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { useSession } from '../hooks/useSession';
import { useAudioCapture } from '../hooks/useAudioCapture';
import { MicButton } from '../components/MicButton';
import { LiveCaption } from '../components/LiveCaption';
import { ResponseCard } from '../components/ResponseCard';

export function SessionView({ config, onBack }) {
  const [transcript, setTranscript] = useState('');
  const [lang, setLang] = useState(config.language || 'auto');
  const [explanation, setExplanation] = useState('');
  const [mode, setMode] = useState('explain');
  const [state, setState] = useState('IDLE');
  const [error, setError] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('connecting');
  const [isRecording, setIsRecording] = useState(false);
  const [hasAudio, setHasAudio] = useState(false);

  const audioElRef = useRef(null);
  const frameSendErrorRef = useRef(false);

  const { connect, sendAudio, close } = useSession({
    initPayload: config,
    onCaption: useCallback((t, l) => {
      setTranscript(t);
      if (l) setLang(l);
    }, []),
    onExplanation: useCallback((t, m, l) => {
      setExplanation(t);
      if (m) setMode(m);
      if (l) setLang(l);
    }, []),
    onAudioStart: useCallback(() => setHasAudio(false), []),
    onAudioEnd: useCallback(() => {}, []),
    onAudioReady: useCallback(() => setHasAudio(true), []),
    onStateChange: useCallback((s) => setState(s), []),
    onConnectionChange: useCallback((status) => {
      setConnectionStatus(status);
      if (status === 'ready') frameSendErrorRef.current = false;
      if (status === 'disconnected') {
        setError('Tutor connection lost. Return to setup and start a new session.');
      }
    }, []),
    onError: useCallback((err) => {
      setState('IDLE');
      setError(err.message || 'Tutor connection failed.');
    }, []),
    audioElRef,
  });

  const { start, stop } = useAudioCapture({
    onFrame: useCallback((chunk) => {
      if (!sendAudio(chunk) && !frameSendErrorRef.current) {
        frameSendErrorRef.current = true;
        setError('Tutor connection lost while sending audio.');
      }
    }, [sendAudio]),
    onStart: useCallback(() => {
      setError(null);
      setIsRecording(true);
      setState('LISTENING');
    }, []),
    onStop: useCallback(() => {
      setIsRecording(false);
      setState((current) => current === 'LISTENING' ? 'TRANSCRIBING' : current);
    }, []),
    onError: useCallback((err) => {
      setIsRecording(false);
      setState('IDLE');
      setError(err.message || 'Microphone access failed.');
    }, []),
  });

  useEffect(() => {
    const timer = window.setTimeout(connect, 0);
    return () => {
      window.clearTimeout(timer);
      close();
    };
  }, [connect, close]);

  useEffect(() => {
    if (connectionStatus !== 'ready' && isRecording) stop();
  }, [connectionStatus, isRecording, stop]);

  const labelMap = {
    IDLE: connectionStatus === 'ready' ? 'Tap to ask' : 'Connecting to tutor\u2026',
    LISTENING: 'Listening — tap to send',
    TRANSCRIBING: 'Processing your question\u2026',
    THINKING: 'Thinking\u2026',
    SPEAKING: 'Speaking\u2026',
  };

  const isListening = state === 'LISTENING' || state === 'TRANSCRIBING';
  const isBusy = state === 'TRANSCRIBING' || state === 'THINKING' || state === 'SPEAKING';
  const micDisabled = connectionStatus !== 'ready' || (isBusy && !isRecording);

  const handleMicToggle = useCallback(() => {
    if (connectionStatus !== 'ready') return;
    if (isRecording) {
      stop();
      return;
    }

    setError(null);
    setIsRecording(true);
    setState('LISTENING');
    start();
  }, [connectionStatus, isRecording, start, stop]);

  return (
    <div
      className="session-view"
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        minHeight: '480px',
        background: '#F7F4EE',
        fontFamily: "'Noto Sans', system-ui, sans-serif",
        overflow: 'hidden',
      }}
    >
      {/* ── Header bar ── */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '10px 16px',
          background: '#FFFFFF',
          borderBottom: '1px solid #E8E2D9',
        }}
      >
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            style={{
              background: 'none',
              border: 'none',
              fontSize: '18px',
              cursor: 'pointer',
              color: '#9B8FB0',
              padding: '4px',
              lineHeight: 1,
            }}
          >
            &larr;
          </button>
        )}
        <div
          style={{
            fontSize: '11px',
            fontWeight: 700,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            color: '#9B8FB0',
            flex: 1,
          }}
        >
          Session active
        </div>
        <span
          role="status"
          style={{
            fontSize: '10px',
            fontWeight: 700,
            color: connectionStatus === 'ready' ? '#3DAE6E' : '#9B8FB0',
            whiteSpace: 'nowrap',
          }}
        >
          {connectionStatus === 'ready' ? 'CONNECTED' : connectionStatus.toUpperCase()}
        </span>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: '#1A1033',
            background: '#EDE9FF',
            padding: '3px 10px',
            borderRadius: '12px',
            border: '1px solid #5B4FCF33',
          }}
        >
          {config.subject.charAt(0).toUpperCase() + config.subject.slice(1)} · Class {config.grade}
        </span>
        <span
          style={{
            fontSize: '11px',
            fontWeight: 700,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            color: '#9B8FB0',
            background: '#F7F4EE',
            padding: '3px 10px',
            borderRadius: '12px',
            border: '1px solid #E8E2D9',
          }}
        >
          {lang || 'auto'}
        </span>
      </header>

      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          display: 'grid',
          gridTemplateRows: 'minmax(160px, 2fr) minmax(160px, 2fr) minmax(132px, 1fr)',
        }}
      >
        {/* ── Transcript zone (top 40%) ── */}
        <div
          style={{
            minHeight: 0,
            padding: '16px',
            overflowY: 'auto',
            background: '#FFFFFF',
            borderBottom: '1px solid #E8E2D9',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '10px',
            }}
          >
            <div
              style={{
                fontSize: '10px',
                fontWeight: 700,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: '#9B8FB0',
              }}
            >
              Live transcript
            </div>
            <span
              style={{
                fontSize: '10px',
                fontWeight: 700,
                color: isListening ? '#5B4FCF' : '#9B8FB0',
              }}
            >
              {isListening ? 'STREAMING' : 'IDLE'}
            </span>
          </div>
          <div
            style={{
              flex: 1,
              padding: '16px 18px',
              borderRadius: '12px',
              background: '#FFFFFF',
              border: `1px solid ${isListening ? '#5B4FCF33' : '#E8E2D9'}`,
              color: '#1A1033',
              fontFamily: "'Noto Sans', system-ui, sans-serif",
              fontSize: '18px',
              fontWeight: 500,
              lineHeight: 1.6,
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              boxShadow: '0 2px 8px rgba(26,16,51,0.06)',
              overflowWrap: 'anywhere',
            }}
          >
            <span
              style={{
                width: '8px',
                height: '8px',
                borderRadius: '50%',
                background: isListening ? '#5B4FCF' : '#C7BFD6',
                display: 'inline-block',
                animation: isListening ? 'captionBlink 1.2s ease-in-out infinite' : 'none',
                flexShrink: 0,
              }}
            />
            <span style={{ flex: 1 }}>{transcript || '\u2014'}</span>
            <span
              style={{
                fontSize: '10px',
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: '#9B8FB0',
                flexShrink: 0,
              }}
            >
              {lang || 'hi-IN'}
            </span>
            <style>{`
              @keyframes captionBlink {
                0%, 100% { opacity: 1; }
                50% { opacity: 0.35; }
              }
            `}</style>
          </div>
        </div>

        {/* ── Response zone (middle 40%) ── */}
        <div
          style={{
            minHeight: 0,
            padding: '16px',
            overflowY: 'auto',
            background: '#F7F4EE',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '10px',
          }}
        >
          <ResponseCard text={explanation} mode={mode} lang={lang} />
          <audio
            ref={audioElRef}
            controls
            preload="none"
            aria-label="Tutor response audio"
            style={{
              display: hasAudio ? 'block' : 'none',
              width: 'min(100%, 720px)',
              height: '40px',
            }}
          />
        </div>

        {/* ── Mic button zone (bottom 20%) ── */}
        <div
          style={{
            minHeight: 0,
            padding: '12px 16px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            background: '#FFFFFF',
            borderTop: '1px solid #E8E2D9',
          }}
        >
          <div style={{ fontSize: '11px', fontWeight: 600, color: '#1A1033' }}>
            {labelMap[state] || 'Hold to ask'}
          </div>
          <MicButton
            state={state}
            isRecording={isRecording}
            disabled={micDisabled}
            onToggleCapture={handleMicToggle}
          />
          {error && (
            <div
              style={{
                fontSize: '11px',
                color: '#BE185D',
                background: '#FCE7F3',
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid #F4A22333',
                maxWidth: '300px',
                textAlign: 'center',
              }}
            >
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
