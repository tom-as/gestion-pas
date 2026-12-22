import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { aplicarTemaGuardado } from './lib/useDarkMode';
import '@fontsource/red-hat-display/500.css';
import '@fontsource/red-hat-display/700.css';
import '@fontsource/red-hat-display/900.css';
import './index.css';

aplicarTemaGuardado();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
