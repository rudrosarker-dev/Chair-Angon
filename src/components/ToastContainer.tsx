import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useCms } from '../store/cmsStore';

export function ToastContainer() {
  const { toasts, dismissToast } = useCms();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] flex flex-col items-center gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none no-print"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto flex items-center gap-2.5 bg-[#111111] text-white text-xs sm:text-sm px-4 py-3 rounded-xl shadow-xl border border-white/10"
        >
          {t.tone === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {t.tone === 'error' && <XCircle className="w-4 h-4 text-red-400 shrink-0" />}
          {t.tone === 'info' && <Info className="w-4 h-4 text-[#FF9B76] shrink-0" />}
          <span className="flex-1 leading-snug">{t.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(t.id)}
            aria-label="Dismiss notification"
            className="text-white/60 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
