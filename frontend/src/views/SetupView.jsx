/**
 * SetupView.jsx
 * Single-page setup form: Grade, Subject, Language preference, Voice Clone.
 * No tabs, no sidebars. Pill-button selectors.
 */

import { useState, useCallback } from 'react';
import { VoiceCloneUpload } from '../components/VoiceCloneUpload';

const GRADES = [6, 7, 8, 9, 10, 11, 12];
const SUBJECTS = [
  { key: 'science', label: 'Science' },
  { key: 'maths', label: 'Maths' },
  { key: 'history', label: 'History' },
  { key: 'geography', label: 'Geography' },
  { key: 'hindi', label: 'Hindi' },
];
const LANGUAGES = [
  { key: 'auto', label: 'Auto-detect' },
  { key: 'hi-IN', label: 'Hindi' },
  { key: 'ta-IN', label: 'Tamil' },
  { key: 'te-IN', label: 'Telugu' },
  { key: 'kn-IN', label: 'Kannada' },
  { key: 'bn-IN', label: 'Bengali' },
  { key: 'mr-IN', label: 'Marathi' },
];

export function SetupView({ onStart }) {
  const [grade, setGrade] = useState(9);
  const [subject, setSubject] = useState('science');
  const [language, setLanguage] = useState('auto');
  const [speakerEmbedding, setSpeakerEmbedding] = useState(null);
  const [voiceReady, setVoiceReady] = useState(false);
  const [loading, setLoading] = useState(false);

  const pillStyle = (active) => ({
    display: 'inline-block',
    padding: '8px 14px',
    borderRadius: '9999px',
    border: `1px solid ${active ? '#1A1033' : '#C7BFD6'}`,
    background: active ? '#1A1033' : '#FFFFFF',
    color: active ? '#F4A223' : '#1A1033',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
    margin: '4px 6px 4px 0',
    transition: 'all 0.15s ease',
    userSelect: 'none',
  });

  const handleStart = useCallback(() => {
    setLoading(true);
    const payload = {
      subject,
      grade,
      language: language === 'auto' ? undefined : language,
    };
    if (speakerEmbedding) payload.voice_embedding = speakerEmbedding;
    onStart(payload);
  }, [subject, grade, language, speakerEmbedding, onStart]);

  return (
    <div
      className="setup-view"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: '100vh',
        padding: '24px',
        background: '#F7F4EE',
        fontFamily: "'Noto Sans', system-ui, sans-serif",
      }}
    >
      <div
        style={{
          textAlign: 'center',
          marginBottom: '40px',
        }}
      >
        <div
          style={{
            display: 'inline-block',
            background: '#EDE9FF',
            color: '#5B4FCF',
            fontSize: '11px',
            fontWeight: 600,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            padding: '4px 12px',
            borderRadius: '20px',
            marginBottom: '12px',
          }}
        >
          Great Indian AI Internship Challenge 2026
        </div>
        <h1
          style={{
            fontSize: 'clamp(28px, 6vw, 44px)',
            fontWeight: 700,
            color: '#1A1033',
            lineHeight: 1.1,
            margin: '0 0 10px',
          }}
        >
          Vaak<span style={{ color: '#F4A223' }}>Shaala</span>
        </h1>
        <p
          style={{
            fontSize: '16px',
            color: '#9B8FB0',
            maxWidth: '540px',
            margin: '0 auto',
            lineHeight: 1.6,
          }}
        >
          Speak your subject question in any Indian language. Get an expressive
          spoken explanation — optionally in your teacher&rsquo;s cloned voice.
        </p>
      </div>

      <div
        style={{
          width: 'min(640px, 92vw)',
          background: '#FFFFFF',
          border: '1px solid #E8E2D9',
          borderRadius: '20px',
          padding: '32px',
          boxShadow: '0 8px 32px rgba(26,16,51,0.10)',
        }}
      >
        <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9B8FB0', marginBottom: '16px' }}>
          1. Choose your class
        </div>
        <div style={{ marginBottom: '24px' }}>
          {GRADES.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGrade(g)}
              style={pillStyle(grade === g)}
            >
              Class {g}
            </button>
          ))}
        </div>

        <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9B8FB0', marginBottom: '16px' }}>
          2. Choose subject
        </div>
        <div style={{ marginBottom: '24px' }}>
          {SUBJECTS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setSubject(s.key)}
              style={pillStyle(subject === s.key)}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9B8FB0', marginBottom: '16px' }}>
          3. Language preference (optional)
        </div>
        <div style={{ marginBottom: '24px' }}>
          {LANGUAGES.map((l) => (
            <button
              key={l.key}
              type="button"
              onClick={() => setLanguage(l.key)}
              style={pillStyle(language === l.key)}
            >
              {l.label}
            </button>
          ))}
        </div>

        <div style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#9B8FB0', marginBottom: '12px' }}>
          4. Voice clone (optional)
        </div>
        <VoiceCloneUpload
          onEmbeddingReady={(emb) => {
            setSpeakerEmbedding(emb);
            setVoiceReady(true);
          }}
          onError={(err) => console.warn('Voice clone error:', err)}
        />
        {voiceReady && (
          <div
            style={{
              marginTop: '10px',
              color: '#3DAE6E',
              fontSize: '12px',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span style={{ color: '#3DAE6E' }}>✓</span> Teacher voice ready
          </div>
        )}

        <div style={{ marginTop: '34px', display: 'flex', justifyContent: 'center' }}>
          <button
            type="button"
            onClick={handleStart}
            disabled={loading}
            style={{
              padding: '14px 40px',
              borderRadius: '12px',
              border: 'none',
              background: '#1A1033',
              color: '#fff',
              fontSize: '16px',
              fontWeight: 700,
              letterSpacing: '0.04em',
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.6 : 1,
              transition: 'all 0.2s ease',
              boxShadow: '0 4px 14px rgba(26,16,51,0.15)',
            }}
          >
            {loading ? 'Starting session\u2026' : 'Start Session'}
          </button>
        </div>
      </div>
    </div>
  );
}
