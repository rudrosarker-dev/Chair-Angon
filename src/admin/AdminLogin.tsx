import React, { useEffect, useState } from 'react';
import { AlertTriangle, ArrowLeft, Lock } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { Link } from '../context/RouterContext';
import { useCms } from '../store/cmsStore';
import {
  getLockoutStatus,
  MAX_LOGIN_ATTEMPTS,
  recordFailedLogin,
  resetLoginLockout,
  sha256Hex,
  type LoginLockoutState,
} from '../utils/auth';
import { isSupabaseConfigured, supabaseSignInWithPassword } from '../utils/supabaseAdapter';

const LOCKOUT_KEY = 'chair_angan_admin_lockout_v1';

export function loadLockoutState(): LoginLockoutState {
  try {
    const raw = window.localStorage.getItem(LOCKOUT_KEY);
    if (!raw) return resetLoginLockout();
    return JSON.parse(raw) as LoginLockoutState;
  } catch {
    return resetLoginLockout();
  }
}

export function saveLockoutState(next: LoginLockoutState) {
  try {
    window.localStorage.setItem(LOCKOUT_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function AdminLogin() {
  const { setAdminSession, state, pushToast, backendStatus } = useCms();
  const supabaseReady = isSupabaseConfigured();
  const nodeBackendReady = backendStatus.backendActive;
  const allowPreviewMode =
    (!import.meta.env.PROD || __ENABLE_DEMO_MODE__) && !nodeBackendReady && !supabaseReady;
  const isProdMissingBackend =
    import.meta.env.PROD && !nodeBackendReady && !supabaseReady && !allowPreviewMode;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [idleNotice] = useState<boolean>(() => {
    try {
      const flagged = window.sessionStorage.getItem('chair_angan_admin_idle_logout') === '1';
      if (flagged) window.sessionStorage.removeItem('chair_angan_admin_idle_logout');
      return flagged;
    } catch {
      return false;
    }
  });
  const [loading, setLoading] = useState(false);
  const [lockout, setLockout] = useState<LoginLockoutState>(() => loadLockoutState());
  const [nowTick, setNowTick] = useState(Date.now());

  const status = getLockoutStatus(lockout, nowTick);

  useEffect(() => {
    if (!status.isLocked) return;
    const id = window.setInterval(() => setNowTick(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [status.isLocked]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const currentStatus = getLockoutStatus(lockout, Date.now());
    if (currentStatus.isLocked) {
      setError(`Too many failed attempts. Locked for ${currentStatus.remainingSeconds}s.`);
      return;
    }

    setLoading(true);
    try {
      if (nodeBackendReady) {
        const resp = await fetch('/api/auth/admin/login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: email.trim(), password }),
        });
        const data = (await resp.json()) as { ok?: boolean; error?: string };
        if (resp.ok && data.ok) {
          const reset = resetLoginLockout();
          saveLockoutState(reset);
          setLockout(reset);
          setAdminSession('cookie-session');
          pushToast('Signed in to CHAIR ANGAN Admin', 'success');
          return;
        }
        const nextLock = recordFailedLogin(lockout, Date.now());
        saveLockoutState(nextLock);
        setLockout(nextLock);
        const st = getLockoutStatus(nextLock, Date.now());
        setError(
          st.isLocked
            ? 'Account locked for 15 minutes after 5 failed attempts.'
            : `${data.error || 'Invalid credentials'} (${st.attemptsLeft} attempts remaining)`
        );
        return;
      }

      if (supabaseReady) {
        const res = await supabaseSignInWithPassword(email.trim(), password);
        if (res.ok && res.accessToken) {
          const reset = resetLoginLockout();
          saveLockoutState(reset);
          setLockout(reset);
          setAdminSession(res.accessToken);
          pushToast('Signed in to CHAIR ANGAN Admin', 'success');
          return;
        }
        const nextLock = recordFailedLogin(lockout, Date.now());
        saveLockoutState(nextLock);
        setLockout(nextLock);
        const st = getLockoutStatus(nextLock, Date.now());
        setError(
          st.isLocked
            ? 'Account locked for 15 minutes after 5 failed attempts.'
            : `${res.error || 'Invalid credentials'} (${st.attemptsLeft} attempts remaining)`
        );
        return;
      }

      // Preview / Demo mode when backend is not configured (dev or explicit __ENABLE_DEMO_MODE__).
      if ((!import.meta.env.PROD || __ENABLE_DEMO_MODE__) && allowPreviewMode) {
        const enteredHash = await sha256Hex(`chairangan:${password}`);
        const devFallbackHash = await sha256Hex('chairangan:ChairAngan2026!');

        const isValid =
          email.trim().toLowerCase() === 'admin@chairangan.com' &&
          enteredHash === devFallbackHash;

        if (isValid) {
          const reset = resetLoginLockout();
          saveLockoutState(reset);
          setLockout(reset);
          setAdminSession(`preview-session-${Date.now()}`);
          pushToast('Signed in to CHAIR ANGAN Admin (Preview Mode)', 'success');
          return;
        }

        const nextLock = recordFailedLogin(lockout, Date.now());
        saveLockoutState(nextLock);
        setLockout(nextLock);
        const st = getLockoutStatus(nextLock, Date.now());
        setError(
          st.isLocked
            ? 'Brute-force protection active: locked for 15 minutes after 5 failed attempts.'
            : `Invalid email or password. ${st.attemptsLeft} of ${MAX_LOGIN_ATTEMPTS} attempts remaining.`
        );
        return;
      }

      setError(
        'Authentication service is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#E5E7EB] rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-center justify-between">
          <BrandLogo brandName={state.settings.brandName} />
          <Link
            to="/"
            className="inline-flex items-center gap-1 text-xs text-[#555B66] hover:text-[#111111]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Storefront</span>
          </Link>
        </div>

        <div className="space-y-1">
          <h1 className="text-xl font-semibold text-[#111111]">Admin Sign In</h1>
          <p className="text-xs text-[#555B66]">
            Sign in with your administrator email and password to manage CHAIR ANGAN.
          </p>
        </div>

        {(!import.meta.env.PROD || __ENABLE_DEMO_MODE__) && allowPreviewMode && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs space-y-1"
          >
            <div className="font-semibold">Preview Mode Active (Local Browser Storage)</div>
            <div>
              Changes are saved in this browser until Supabase is connected.
            </div>
          </div>
        )}

        {isProdMissingBackend && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Backend Auth is not configured. Start the Node/Neon server or configure{' '}
              <code className="font-mono-tabular">ADMIN_EMAIL</code> /{' '}
              <code className="font-mono-tabular">ADMIN_PASSWORD</code>.
            </span>
          </div>
        )}

        {idleNotice && (
          <div
            role="status"
            className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>৩০ মিনিট নিষ্ক্রিয় থাকায় নিরাপত্তার জন্য auto logout হয়েছে। আবার login করুন।</span>
          </div>
        )}

        {status.isLocked && (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs flex items-start gap-2.5"
          >
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Login locked after 5 failed attempts. Try again in{' '}
              <b className="font-mono-tabular">{status.remainingSeconds}s</b>.
            </span>
          </div>
        )}

        {error && !status.isLocked && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="adm-email" className="block text-xs font-semibold text-[#111111] mb-1.5">
              Admin Email
            </label>
            <input
              id="adm-email"
              type="email"
              required
              autoComplete="email"
              disabled={status.isLocked || isProdMissingBackend}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@chairangan.com"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA]/60 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111] disabled:opacity-60"
            />
          </div>

          <div>
            <label htmlFor="adm-pass" className="block text-xs font-semibold text-[#111111] mb-1.5">
              Password
            </label>
            <input
              id="adm-pass"
              type="password"
              required
              autoComplete="current-password"
              disabled={status.isLocked || isProdMissingBackend}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-3.5 py-2.5 text-sm bg-[#F8F9FA]/60 border border-[#E5E7EB] rounded-xl outline-none focus:border-[#111111] disabled:opacity-60"
            />
          </div>

          <button
            type="submit"
            disabled={loading || status.isLocked || isProdMissingBackend}
            className="w-full py-3 bg-[#111111] text-white text-sm font-semibold rounded-xl hover:bg-[#E05A2B] transition-colors disabled:opacity-50 inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            <span>{loading ? 'Verifying...' : 'Sign In'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
