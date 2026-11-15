/**
 * LiveCaption.jsx
 * Shows the student's partial transcript live as they speak, in native script
 * (Devanagari, Tamil, Telugu, etc.) via Noto Sans.
 */

export function LiveCaption({ text, lang }) {
  return (
    <div
      className="live-caption"
      style={{
        padding: '14px 18px',
        borderRadius: '12px',
        background: '#FFFFFF',
        border: '1px solid #E8E2D9',
        color: '#1A1033',
        fontFamily: "'Noto Sans', system-ui, sans-serif",
        fontSize: '17px',
        fontWeight: 500,
        lineHeight: 1.55,
        minHeight: '52px',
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
          background: '#F4A223',
          display: 'inline-block',
          animation: 'captionBlink 1.2s ease-in-out infinite',
          flexShrink: 0,
        }}
      />
      <span style={{ flex: 1 }}>{text || '\u2014'}</span>
      <span
        className="caption-lang"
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
  );
}
