/**
 * MicButton.jsx
 * Large circular tap-to-toggle speech button.
 */

export function MicButton({ state, isRecording, disabled, onToggleCapture }) {
  const listening = state === 'LISTENING' || state === 'TRANSCRIBING';
  const active = isRecording || state === 'SPEAKING' || state === 'THINKING';
  const label = disabled
    ? 'Connecting…'
    : isRecording
      ? 'Tap to send'
      : 'Tap to ask';

  return (
    <button
      type="button"
      className="mic-button"
      aria-label={label}
      aria-pressed={isRecording}
      disabled={disabled}
      onClick={onToggleCapture}
      style={{
        width: '88px',
        height: '88px',
        borderRadius: '50%',
        border: 'none',
        background: disabled
          ? '#9B8FB0'
          : active
          ? '#BE185D'
          : listening
            ? '#5B4FCF'
            : '#1A1033',
        color: '#fff',
        fontFamily: "'Noto Sans', system-ui, sans-serif",
        fontWeight: 700,
        fontSize: '12px',
        letterSpacing: '0.06em',
        textTransform: 'uppercase',
        cursor: disabled ? 'not-allowed' : 'pointer',
        boxShadow: active
          ? '0 0 0 0 rgba(190,24,93,0.6), 0 4px 14px rgba(26,16,51,0.15)'
          : listening
            ? '0 0 0 0 rgba(91,79,207,0.6), 0 4px 14px rgba(26,16,51,0.15)'
            : '0 4px 14px rgba(26,16,51,0.12)',
        transition: 'transform 0.08s ease, box-shadow 0.3s ease, background 0.3s ease',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        flexShrink: 0,
        opacity: disabled ? 0.75 : 1,
      }}
    >
      <div
        className="mic-ring"
        style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          width: listening || active ? '112px' : '0',
          height: listening || active ? '112px' : '0',
          marginTop: listening || active ? '-56px' : '0',
          marginLeft: listening || active ? '-56px' : '0',
          borderRadius: '50%',
          border: `2px solid ${listening ? '#5B4FCF' : active ? '#BE185D' : 'transparent'}`,
          opacity: listening || active ? 0.7 : 0,
          animation: listening || active ? 'micPulse 2s cubic-bezier(0.4,0,0.2,1) infinite' : 'none',
          pointerEvents: 'none',
          transition: 'all 0.3s ease',
        }}
      />
      <span style={{ position: 'relative', zIndex: 1, whiteSpace: 'nowrap' }}>
        {label}
      </span>
      <style>{`
        @keyframes micPulse {
          0% { transform: scale(0.85); opacity: 0.7; }
          70% { transform: scale(1.15); opacity: 0; }
          100% { transform: scale(0.85); opacity: 0; }
        }
      `}</style>
    </button>
  );
}
