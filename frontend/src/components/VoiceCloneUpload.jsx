/**
 * VoiceCloneUpload.jsx
 * Drag-drop zone for the teacher's reference voice (5–30s WAV/MP3).
 * - Shows waveform preview after upload
 * - POSTs to /api/setup/clone → Gnani VC Embeddings API
 * - Returns speaker_embedding → cached, shows "Voice ready ✓"
 */

import { useState, useCallback, useEffect, useRef } from 'react';

export function VoiceCloneUpload({ onEmbeddingReady, onError }) {
  const [file, setFile] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | uploading | ready | error
  const [errorMsg, setErrorMsg] = useState(null);
  const audioRef = useRef(null);

  const MAX_SECONDS = 30;
  const ACCEPT = '.wav,.mp3,.webm,.ogg';

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (files.length) acceptFile(files[0]);
  }, []);

  const acceptFile = useCallback((f) => {
    if (!f.type.match(/audio\/*/) && !ACCEPT.split(',').some((ext) => f.name.toLowerCase().endsWith(ext))) {
      setErrorMsg('Please upload an audio file (.wav / .mp3).');
      setStatus('error');
      return;
    }
    setFile(f);
    setErrorMsg(null);
    setStatus('idle');
    // waveform preview
    const url = URL.createObjectURL(f);
    if (audioRef.current) audioRef.current.src = url;
  }, []);

  const handleUpload = useCallback(async () => {
    if (!file) return;
    setStatus('uploading');
    setErrorMsg(null);
    try {
      const formData = new FormData();
      formData.append('audio', file);
      const res = await fetch('/api/setup/clone', { method: 'POST', body: formData });
      if (!res.ok) throw new Error('Voice clone upload failed');
      const data = await res.json();
      const embedding = data.speaker_embedding || data.data?.voice_clone_embedding || data;
      setStatus('ready');
      onEmbeddingReady?.(embedding);
    } catch (err) {
      console.error(err);
      setErrorMsg(err.message || 'Upload failed');
      setStatus('error');
      onError?.(err);
    }
  }, [file, onEmbeddingReady, onError]);

  const remove = useCallback(() => {
    setFile(null);
    setStatus('idle');
    setErrorMsg(null);
    if (audioRef.current) audioRef.current.src = '';
  }, []);

  return (
    <section
      className="voice-clone-upload"
      style={{
        border: '2px dashed #C7BFD6',
        borderRadius: '14px',
        background: status === 'ready' ? '#EAF4EC' : '#FFFFFF',
        padding: '20px',
        textAlign: 'center',
        transition: 'all 0.2s ease',
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
    >
      <div
        style={{
          fontSize: '12px',
          fontWeight: 700,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          color: '#9B8FB0',
          marginBottom: '10px',
        }}
      >
        Voice Clone (optional)
      </div>

      <label
        style={{
          display: 'block',
          cursor: 'pointer',
          padding: '16px 8px',
          borderRadius: '10px',
          border: file ? '1px dashed #5B4FCF' : '1px dashed #C7BFD6',
          background: file ? '#EDE9FF' : 'transparent',
          transition: 'all 0.15s ease',
        }}
      >
        {status === 'uploading' ? (
          <>Uploading teacher voice\u2026</>
        ) : status === 'ready' ? (
          <>
            <span style={{ color: '#3DAE6E', fontWeight: 700, marginRight: '6px' }}>✓ Voice ready</span>
            {file.name}
          </>
        ) : (
          <>
            <div style={{ fontSize: '24px', marginBottom: '6px' }}>🎤</div>
            <div style={{ fontSize: '14px', fontWeight: 600, color: '#1A1033' }}>
              Drag & drop teacher voice
            </div>
            <div style={{ fontSize: '11px', color: '#9B8FB0', marginTop: '4px' }}>
              5–30s WAV/MP3 · explicit consent required
            </div>
          </>
        )}
        <input
          type="file"
          accept="audio/*"
          style={{ display: 'none' }}
          onChange={(e) => e.target.files && acceptFile(e.target.files[0])}
        />
      </label>

      {file && (
        <div style={{ marginTop: '14px', textAlign: 'left' }}>
          <div style={{ fontSize: '11px', color: '#9B8FB0', marginBottom: '6px', fontWeight: 600 }}>
            Waveform preview
          </div>
          <audio ref={audioRef} controls style={{ width: '100%', height: '34px' }} />
          {status !== 'ready' && (
            <button
              type="button"
              onClick={handleUpload}
              disabled={status === 'uploading'}
              style={{
                marginTop: '8px',
                padding: '8px 16px',
                borderRadius: '8px',
                border: 'none',
                background: '#1A1033',
                color: '#fff',
                fontWeight: 600,
                cursor: status === 'uploading' ? 'not-allowed' : 'pointer',
                opacity: status === 'uploading' ? 0.6 : 1,
              }}
            >
              {status === 'uploading' ? 'Uploading\u2026' : 'Create voice clone'}
            </button>
          )}
          {status === 'ready' && (
            <button
              type="button"
              onClick={remove}
              style={{
                marginTop: '6px',
                padding: '6px 12px',
                borderRadius: '6px',
                border: '1px solid #C7BFD6',
                background: 'transparent',
                color: '#9B8FB0',
                fontSize: '11px',
                cursor: 'pointer',
              }}
            >
              Remove
            </button>
          )}
        </div>
      )}

      {errorMsg && (
        <div
          style={{
            marginTop: '10px',
            fontSize: '11px',
            color: '#BE185D',
            background: '#FCE7F3',
            padding: '6px 10px',
            borderRadius: '6px',
            border: '1px solid #F4A22333',
          }}
        >
          {errorMsg}
        </div>
      )}

      <div
        style={{
          marginTop: '10px',
          fontSize: '10px',
          color: '#9B8FB0',
          fontStyle: 'italic',
        }}
      >
        Ethical: voice cloning needs explicit consent from the voice owner. Optional — app works without it.
      </div>
    </section>
  );
}
