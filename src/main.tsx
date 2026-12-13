import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
// DEMO Trống đồng: font cài sẵn (offline), chỉ bộ ký tự latin + tiếng Việt
import '@fontsource/viaoda-libre/vietnamese-400.css';
import '@fontsource/viaoda-libre/latin-400.css';
import '@fontsource/be-vietnam-pro/vietnamese-400.css';
import '@fontsource/be-vietnam-pro/latin-400.css';
import '@fontsource/be-vietnam-pro/vietnamese-600.css';
import '@fontsource/be-vietnam-pro/latin-600.css';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
