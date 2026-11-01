import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './theme.css';
function Preview() {
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('cellcloud-theme') === 'light' ? 'light' : 'dark'; } catch { return 'dark'; }
  });
  function selectTheme(value) {
    setTheme(value);
    try { localStorage.setItem('cellcloud-theme', value); } catch {}
  }
  return <div className={`preview theme-${theme}`}>
    <div className="appearance-bar">
      <span className="appearance-label">KASPA CELLCLOUD <span>/ APARÊNCIA</span></span>
      <div className="theme-switch" role="group" aria-label="Tema do preview">
        <button type="button" aria-pressed={theme === 'dark'} onClick={() => selectTheme('dark')}><span aria-hidden="true">◐</span> Dark</button>
        <button type="button" aria-pressed={theme === 'light'} onClick={() => selectTheme('light')}><span aria-hidden="true">☼</span> Light</button>
      </div>
    </div>
    <App />
    <footer className="preview-footer"><span>CELLCLOUD / PILOTO</span><span>{theme === 'dark' ? 'DARK' : 'LIGHT'} · MAINNET INATIVA</span></footer>
  </div>;
}
createRoot(document.getElementById('root')).render(<Preview />);
