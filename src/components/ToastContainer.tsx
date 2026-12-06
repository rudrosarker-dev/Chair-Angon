import { Check, Info, X } from 'lucide-react';
import { useCms } from '../store/cmsStore';

const TONE_STYLES = {
  success: {
    iconBg: 'linear-gradient(145deg,#2ee59d,#12a866)',
    shadow: '0 6px 18px rgba(30,200,130,.45)',
  },
  error: {
    iconBg: 'linear-gradient(145deg,#ff8a70,#e84a2d)',
    shadow: '0 6px 18px rgba(232,74,45,.45)',
  },
  info: {
    iconBg: 'linear-gradient(145deg,#8f9bff,#2d30da)',
    shadow: '0 6px 18px rgba(70,80,255,.45)',
  },
} as const;

/**
 * Glass island toast: frosted dark glass pill with a gradient icon circle.
 * If a message contains " — " or ": " the first part becomes the title and
 * the rest a smaller subtitle; otherwise the whole message is the title.
 */
function splitMessage(message: string): { title: string; subtitle?: string } {
  const dash = message.split(' — ');
  if (dash.length > 1 && dash[0].length <= 60) {
    return { title: dash[0], subtitle: dash.slice(1).join(' — ') };
  }
  return { title: message };
}

export function ToastContainer() {
  const { toasts, dismissToast } = useCms();
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[60] flex flex-col items-center gap-2.5 max-w-md w-[calc(100%-2rem)] pointer-events-none no-print"
    >
      <style>{`@keyframes chair-toast-in{from{opacity:0;transform:translateY(18px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}`}</style>
      {toasts.map((t) => {
        const tone = TONE_STYLES[t.tone] || TONE_STYLES.info;
        const { title, subtitle } = splitMessage(t.message);
        return (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto flex items-center gap-3 text-white pl-3 pr-4 py-3 rounded-[22px] max-w-full"
            style={{
              background: 'rgba(28,28,34,.72)',
              backdropFilter: 'blur(18px) saturate(160%)',
              WebkitBackdropFilter: 'blur(18px) saturate(160%)',
              border: '1px solid rgba(255,255,255,.14)',
              boxShadow:
                '0 24px 60px rgba(0,0,0,.5), inset 0 1px 0 rgba(255,255,255,.12)',
              animation: 'chair-toast-in .38s cubic-bezier(.21,1.02,.55,1.15) both',
            }}
          >
            <span
              className="w-9 h-9 rounded-full grid place-items-center shrink-0"
              style={{ background: tone.iconBg, boxShadow: tone.shadow }}
            >
              {t.tone === 'error' ? (
                <X className="w-4 h-4 text-white" strokeWidth={2.8} />
              ) : t.tone === 'info' ? (
                <Info className="w-4 h-4 text-white" strokeWidth={2.8} />
              ) : (
                <Check className="w-4 h-4 text-white" strokeWidth={2.8} />
              )}
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold leading-snug tracking-[-0.01em]">
                {title}
              </span>
              {subtitle && (
                <span className="block text-xs leading-snug mt-0.5 text-white/60">
                  {subtitle}
                </span>
              )}
            </span>
            {t.actionLabel && t.onAction && (
              <button type="button" onClick={() => { t.onAction?.(); dismissToast(t.id); }}
                className="shrink-0 ml-1 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white text-xs font-bold cursor-pointer">
                {t.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="text-white/50 hover:text-white shrink-0 ml-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
