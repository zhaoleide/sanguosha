import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import './index.css';

if (
  typeof document !== 'undefined' &&
  !document.querySelector("link[rel*='icon']")
) {
  const iconLink = document.createElement('link');
  iconLink.rel = 'icon';
  iconLink.type = 'image/svg+xml';
  iconLink.href =
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0b1d21"/><rect x="4" y="4" width="56" height="56" rx="11" fill="none" stroke="#e5c07b" stroke-width="3"/><text x="32" y="43" text-anchor="middle" font-size="30" font-family="serif" font-weight="bold" fill="#e5c07b">杀</text></svg>'
    );
  document.head.appendChild(iconLink);
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
