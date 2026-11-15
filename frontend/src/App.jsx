/**
 * App.jsx
 * Root component: SetupView or SessionView.
 * Imports design tokens for the VaakShaala palette & typography.
 */

import { useState } from 'react';
import { SetupView } from './views/SetupView';
import { SessionView } from './views/SessionView';
import './styles/tokens.css';

export default function App() {
  const [view, setView] = useState('setup'); // 'setup' | 'session'
  const [config, setConfig] = useState(null);

  return (
    <div className="app" style={{ minHeight: '100vh' }}>
      {view === 'setup' ? (
        <SetupView onStart={(payload) => {
          setConfig(payload);
          setView('session');
        }} />
      ) : (
        <SessionView
          config={config}
          onBack={() => setView('setup')}
        />
      )}
    </div>
  );
}
