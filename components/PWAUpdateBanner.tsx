import React, { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';

declare global {
  interface Window {
    __SACCOS_APPLY_PWA_UPDATE__?: (reloadPage?: boolean) => Promise<void>;
  }
}

export const PWAUpdateBanner: React.FC = () => {
  const [updateReady, setUpdateReady] = useState(false);
  const [isApplying, setIsApplying] = useState(false);

  useEffect(() => {
    const handleUpdateAvailable = () => {
      setUpdateReady(true);
    };
    window.addEventListener('saccos_pwa_update_available', handleUpdateAvailable);
    return () => {
      window.removeEventListener('saccos_pwa_update_available', handleUpdateAvailable);
    };
  }, []);

  if (!updateReady) return null;

  const handleApplyUpdate = async () => {
    setIsApplying(true);
    try {
      if (typeof window.__SACCOS_APPLY_PWA_UPDATE__ === 'function') {
        await window.__SACCOS_APPLY_PWA_UPDATE__(true);
      } else {
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  };

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 right-4 z-[9997] flex items-center gap-2.5 rounded-xl bg-slate-900 text-white px-3.5 py-2.5 text-xs font-semibold shadow-2xl border border-emerald-500/40 print:hidden"
    >
      <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
      <span>New version ready</span>
      <button
        type="button"
        disabled={isApplying}
        onClick={() => void handleApplyUpdate()}
        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-white transition-colors cursor-pointer disabled:opacity-60"
      >
        <RefreshCw size={12} className={isApplying ? 'animate-spin' : ''} />
        <span>{isApplying ? 'Updating...' : 'Refresh'}</span>
      </button>
      <button
        type="button"
        onClick={() => setUpdateReady(false)}
        aria-label="Dismiss update notification"
        className="p-1 text-slate-400 hover:text-white rounded-md transition-colors cursor-pointer"
      >
        <X size={13} />
      </button>
    </div>
  );
};

export default PWAUpdateBanner;
