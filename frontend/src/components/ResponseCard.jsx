/**
 * ResponseCard.jsx
 * Displays the tutor's explanation text.
 * Soft highlight on "insight" sentences; fade-in on new response.
 */

export function ResponseCard({ text, mode, lang }) {
  const insightHighlight = mode === 'explain' ? '#FCE7F3' : '#DCFCE7';
  const accent = mode === 'simplify' ? '#0F9D6B' : '#BE185D';

  return (
    <div
      className="response-card"
      tabIndex={0}
      aria-label="Tutor explanation"
      style={{
        padding: '20px 24px',
        paddingTop: '44px',
        borderRadius: '16px',
        background: '#FFFFFF',
        border: `1px solid ${insightHighlight}`,
        color: '#1A1033',
        fontFamily: "'Noto Sans', system-ui, sans-serif",
        fontSize: '18px',
        lineHeight: 1.7,
        minHeight: '120px',
        width: '100%',
        maxWidth: '960px',
        minWidth: 0,
        maxHeight: '100%',
        boxShadow: '0 4px 16px rgba(26,16,51,0.08)',
        overflowWrap: 'anywhere',
        whiteSpace: 'pre-wrap',
        position: 'relative',
        overflowX: 'hidden',
        overflowY: 'auto',
      }}
    >
      {/* Mode badge */}
      <span
        style={{
          position: 'absolute',
          top: '12px',
          right: '14px',
          fontSize: '10px',
          fontWeight: 700,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          color: accent,
          background: accent === '#0F9D6B' ? '#DCFCE7' : '#FCE7F3',
          padding: '3px 8px',
          borderRadius: '20px',
          border: `1px solid ${accent}33`,
        }}
      >
        {mode === 'simplify' ? 'Simplified' : 'Explaining'}
      </span>
      {/* Language badge */}
      <span
        style={{
          position: 'absolute',
          top: '12px',
          left: '14px',
          fontSize: '10px',
          fontWeight: 700,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          color: '#9B8FB0',
          background: '#F7F4EE',
          padding: '3px 8px',
          borderRadius: '20px',
          border: '1px solid #E8E2D9',
        }}
      >
        {lang || 'hi-IN'}
      </span>
      <div style={{ marginTop: '8px' }}>{text || '—'}</div>
      <style>{`
        .response-card {
          animation: responseFade 0.45s ease-out;
        }
        @keyframes responseFade {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  );
}
