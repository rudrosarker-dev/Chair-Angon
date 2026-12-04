import React, { useCallback, useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { useRouter } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import { useOverlayBehavior } from '../utils/useOverlayBehavior';

export function GoogleGIcon({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v2.98h3.86c2.26-2.09 3.56-5.17 3.56-8.8z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-2.98c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.31c-.24-.72-.38-1.49-.38-2.31s.14-1.59.38-2.31V6.6H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.4l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.6l3.98 3.09c.95-2.85 3.6-4.94 6.73-4.94z"
      />
    </svg>
  );
}

export function GoogleAuthModal() {
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    backendStatus,
    signInWithGooglePreview,
    state,
  } = useCms();
  const { pathname } = useRouter();

  const isPreviewDemoAllowed =
    (!import.meta.env.PROD || __ENABLE_DEMO_MODE__) && !backendStatus.googleOAuthConfigured;

  const [previewName, setPreviewName] = useState('Mahmudul Hasan');
  const [previewEmail, setPreviewEmail] = useState('mahmudul.customer@gmail.com');
  const [error, setError] = useState<string | null>(null);
  const closeModal = useCallback(() => {
    setIsAuthModalOpen(false);
  }, [setIsAuthModalOpen]);

  useOverlayBehavior(isAuthModalOpen, closeModal);

  if (!isAuthModalOpen) return null;

  const handleRealGoogleRedirect = () => {
    setError(null);
    if (backendStatus.backendActive && backendStatus.googleOAuthConfigured) {
      const safeReturn = pathname.startsWith('/') ? pathname : '/';
      window.location.href = `/api/auth/google?returnTo=${encodeURIComponent(safeReturn)}`;
      return;
    }
    setError(
      'Google OAuth পরিবেশ ভেরিয়েবল (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) এখনো সার্ভারে যুক্ত করা হয়নি।'
    );
  };

  const handlePreviewSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanEmail = previewEmail.trim().toLowerCase();
    const cleanName = previewName.trim();
    if (cleanName.length < 2) {
      setError('অনুগ্রহ করে আপনার নাম লিখুন।');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('অনুগ্রহ করে একটি সঠিক ইমেইল দিন।');
      return;
    }
    signInWithGooglePreview(cleanName, cleanEmail);
    setIsAuthModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overscroll-contain">
      <button
        type="button"
        aria-label="Close sign in dialog"
        onClick={closeModal}
        className="fixed inset-0 bg-black/55 backdrop-blur-[2px] touch-none animate-overlay-fade"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="google-auth-title"
        className="relative z-10 w-full max-w-md bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5 animate-modal-pop"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-semibold mb-2">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Verified Buyer Protection</span>
            </span>
            <h2 id="google-auth-title" className="text-xl font-semibold text-[#111111]">
              Sign in to {state.settings.brandName}
            </h2>
            <p className="text-xs text-[#555B66] mt-1 leading-relaxed">
              নিরাপদ অর্ডার, ফ্রি হোম ডেলিভারি ও অর্ডার ট্র্যাকিংয়ের জন্য Google অ্যাকাউন্ট দিয়ে সাইন ইন করুন।
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(false)}
            aria-label="Close modal"
            className="p-1.5 text-[#555B66] hover:text-[#111111] rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
            {error}
          </div>
        )}

        {backendStatus.backendActive && backendStatus.googleOAuthConfigured ? (
          <button
            type="button"
            onClick={handleRealGoogleRedirect}
            className="w-full py-3 px-4 bg-white border-2 border-[#111111] hover:bg-[#F8F9FA] text-[#111111] text-sm font-semibold rounded-xl flex items-center justify-center gap-3 transition-colors cursor-pointer"
          >
            <GoogleGIcon className="w-5 h-5" />
            <span>Continue with Google</span>
          </button>
        ) : isPreviewDemoAllowed ? (
          <form onSubmit={handlePreviewSignIn} className="space-y-4">
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-[11px] leading-relaxed">
              <b>Preview Mode:</b> Hostinger-এ `GOOGLE_CLIENT_ID` যুক্ত করলে সরাসরি অফিশিয়াল Google OAuth পেজে যাবে। এখন প্রিভিউ টেস্টের জন্য নিচে ক্লিক করে সাইন ইন করুন।
            </div>
            <div className="space-y-3">
              <div>
                <label htmlFor="g-prev-name" className="block text-xs font-semibold text-[#111111] mb-1">
                  Google Account Name
                </label>
                <input
                  id="g-prev-name"
                  type="text"
                  required
                  value={previewName}
                  onChange={(e) => setPreviewName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
                />
              </div>
              <div>
                <label htmlFor="g-prev-email" className="block text-xs font-semibold text-[#111111] mb-1">
                  Google Email (Gmail)
                </label>
                <input
                  id="g-prev-email"
                  type="email"
                  required
                  value={previewEmail}
                  onChange={(e) => setPreviewEmail(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#F8F9FA] border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111]"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3 px-4 bg-[#111111] hover:bg-[#E05A2B] text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-3 transition-colors cursor-pointer"
            >
              <span className="bg-white p-1 rounded-full flex items-center justify-center">
                <GoogleGIcon className="w-4 h-4" />
              </span>
              <span>Continue with Google</span>
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={handleRealGoogleRedirect}
            className="w-full py-3 px-4 bg-white border-2 border-[#111111] text-[#111111] text-sm font-semibold rounded-xl flex items-center justify-center gap-3 cursor-pointer"
          >
            <GoogleGIcon className="w-5 h-5" />
            <span>Continue with Google</span>
          </button>
        )}

        <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-center gap-2 text-[11px] text-[#555B66]">
          <Lock className="w-3.5 h-3.5 text-emerald-700" />
          <span>OAuth 2.0 Verified · Zero Password Exposure</span>
        </div>
      </div>
    </div>
  );
}
