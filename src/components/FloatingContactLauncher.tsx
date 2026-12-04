import { useEffect, useRef, useState } from 'react';
import { Phone, X } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import { sanitizeUrl } from '../utils/security';

/**
 * STRICT SINGLE EXPANDABLE FLOATING CONTACT LAUNCHER:
 * - Only ONE circular floating button (w-14 h-14) in bottom-right across all storefront pages.
 * - Desktop: Hovering strictly on the circular button opens 3 action buttons vertically UPWARD
 *   (Messenger, WhatsApp, Call Now); leaving the outer wrapper closes it cleanly.
 *   When closed, the fan-out container is collapsed (hidden) so zero invisible hover hitbox exists.
 * - Mobile: Tapping toggles open/closed; tapping outside closes it.
 */
export function FloatingContactLauncher() {
  const { state } = useCms();
  const { pathname } = useRouter();
  const isProductPage = pathname.startsWith('/product/');
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside, { passive: true });
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
    };
  }, []);

  const cleanWa = state.settings.whatsappNumber.replace(/\D/g, '') || '8801910048182';
  const cleanTel = state.settings.phone.replace(/\s+/g, '') || '+8801910048182';
  const messengerHref = sanitizeUrl(state.settings.messengerUrl || 'https://m.me/chairangan');
  const whatsappHref = `https://wa.me/${cleanWa}?text=${encodeURIComponent(
    'আসসালামু আলাইকুম CHAIR ANGAN, আমি একটি চেয়ার/সোফা সম্পর্কে জানতে চাই।'
  )}`;
  const telHref = `tel:${cleanTel}`;

  return (
    <div
      ref={containerRef}
      onMouseLeave={() => setOpen(false)}
      className={`fixed right-5 z-40 flex flex-col items-end no-print transition-all ${
        isProductPage ? 'bottom-20 lg:bottom-5' : 'bottom-5'
      }`}
    >
      {/* Collapsed completely when closed so zero invisible hitbox exists above the button */}
      {open && (
        <div className="flex flex-col items-end gap-3 pb-3 animate-[fadeSlideUp_180ms_ease-out]">
          {/* 1. Messenger (Top) */}
          <div className="flex items-center gap-2.5">
            <span className="bg-[#111111] text-white text-xs font-medium px-2.5 py-1 rounded-md shadow-md whitespace-nowrap">
              Messenger
            </span>
            <a
              href={messengerHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat on Facebook Messenger"
              className="w-12 h-12 rounded-full bg-[#0084FF] text-white shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
                <path d="M12 2C6.48 2 2 6.14 2 11.25c0 2.91 1.45 5.5 3.72 7.2V22l3.42-1.88c.91.25 1.87.38 2.86.38 5.52 0 10-4.14 10-9.25S17.52 2 12 2zm1.04 12.46l-2.55-2.72-4.97 2.72 5.47-5.81 2.61 2.72 4.91-2.72-5.47 5.81z" />
              </svg>
            </a>
          </div>

          {/* 2. WhatsApp (Middle) */}
          <div className="flex items-center gap-2.5">
            <span className="bg-[#111111] text-white text-xs font-medium px-2.5 py-1 rounded-md shadow-md whitespace-nowrap">
              WhatsApp
            </span>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat on WhatsApp"
              className="w-12 h-12 rounded-full bg-[#25D366] text-white shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" aria-hidden="true">
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.77 13.97c-.24.68-1.42 1.3-1.97 1.38-.5.08-1.15.11-1.85-.12-.43-.14-.98-.32-1.68-.62-2.96-1.28-4.89-4.26-5.04-4.46-.15-.2-1.2-1.6-1.2-3.05s.76-2.16 1.03-2.46c.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.24.59.83 2.04.9 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.44.52-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.05 1.13 1.01 2.09 1.32 2.39 1.47.3.15.47.12.65-.07.17-.2.74-.86.94-1.16.2-.3.39-.25.66-.15.27.1 1.72.81 2.02.96.3.15.49.22.57.35.07.12.07.72-.17 1.4z" />
              </svg>
            </a>
          </div>

          {/* 3. Call Now (Closest to trigger) */}
          <div className="flex items-center gap-2.5">
            <span className="bg-[#111111] text-white text-xs font-medium px-2.5 py-1 rounded-md shadow-md whitespace-nowrap">
              Call Now
            </span>
            <a
              href={telHref}
              aria-label={`Call ${state.settings.phone}`}
              className="w-12 h-12 rounded-full bg-[#B9382C] text-white shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
            >
              <Phone className="w-5 h-5" />
            </a>
          </div>
        </div>
      )}

      {/* Single Primary Floating Launcher Button — onMouseEnter bound strictly here */}
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? 'Close contact options' : 'Contact CHAIR ANGAN via Messenger, WhatsApp, or Call'}
        onMouseEnter={() => setOpen(true)}
        onClick={() => setOpen((v) => !v)}
        className="relative w-14 h-14 rounded-full bg-[#25D366] hover:bg-[#1EBE5D] text-white shadow-xl border border-white/25 flex items-center justify-center transition-colors cursor-pointer"
      >
        {open ? (
          <X className="w-6 h-6" />
        ) : (
          <svg viewBox="0 0 24 24" className="w-7 h-7 fill-current" aria-hidden="true">
            <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2zm5.77 13.97c-.24.68-1.42 1.3-1.97 1.38-.5.08-1.15.11-1.85-.12-.43-.14-.98-.32-1.68-.62-2.96-1.28-4.89-4.26-5.04-4.46-.15-.2-1.2-1.6-1.2-3.05s.76-2.16 1.03-2.46c.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.24.59.83 2.04.9 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.44.52-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.05 1.13 1.01 2.09 1.32 2.39 1.47.3.15.47.12.65-.07.17-.2.74-.86.94-1.16.2-.3.39-.25.66-.15.27.1 1.72.81 2.02.96.3.15.49.22.57.35.07.12.07.72-.17 1.4z" />
          </svg>
        )}
        {/* Pulsing Live Active Dot */}
        {!open && (
          <span
            aria-hidden="true"
            className="absolute top-0.5 right-0.5 flex h-3.5 w-3.5 pointer-events-none"
          >
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#4ADE80] opacity-75" />
            <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-[#4ADE80] ring-2 ring-white" />
          </span>
        )}
      </button>
    </div>
  );
}
