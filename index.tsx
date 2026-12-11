import React from 'react';
import ReactDOM from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import Root from './App';
import { AppErrorBoundary } from './components/AppErrorBoundary';

// Register Service Worker without forcing automatic reloads while the user is logging in or entering data.
// When a new deployment is ready, notify the UI so the user can refresh safely on demand.
const updateSW = registerSW({
  immediate: true,
  onNeedRefresh() {
    window.__SACCOS_APPLY_PWA_UPDATE__ = updateSW;
    window.dispatchEvent(new CustomEvent('saccos_pwa_update_available'));
  },
  onRegisterError(err) {
    console.warn('PWA service worker registration notice:', err);
  },
});

// Recover once if a stale cached HTML references a chunk removed by a fresh deployment
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  try {
    const key = 'saccos_vite_preload_reload_at';
    const last = Number(sessionStorage.getItem(key) || '0');
    const now = Date.now();
    if (now - last > 30_000) {
      sessionStorage.setItem(key, String(now));
      window.location.reload();
    }
  } catch {
    // Ignore storage errors
  }
});

// Suppress Recharts defaultProps warnings globally
const originalError = console.error;
console.error = (...args) => {
  if (typeof args[0] === 'string' && args[0].includes('Support for defaultProps will be removed')) {
    if (args[1] === 'XAxis' || args[1] === 'YAxis' || args[1] === 'XAxisSettingsDispatcher' || args[1] === 'YAxisSettingsDispatcher') {
      return;
    }
  }
  originalError.call(console, ...args);
};

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <AppErrorBoundary>
      <Root />
    </AppErrorBoundary>
  </React.StrictMode>
);
