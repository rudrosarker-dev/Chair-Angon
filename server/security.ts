import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';

export const SESSION_COOKIE_NAME = 'chair_angan_session';
export const OAUTH_STATE_COOKIE_NAME = 'chair_angan_oauth_state';
export const UI_HINT_COOKIE_NAME = 'chair_angan_ui_hint';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // customer: 7 days
export const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60; // admin: 12 hours absolute
export const ADMIN_IDLE_TIMEOUT_SECONDS = 30 * 60; // admin: 30 min inactivity
const ADMIN_ACTIVITY_REFRESH_SECONDS = 60; // re-issue cookie at most once a minute
const ADMIN_TOKEN_VERSION = 2; // v1 (7-day, no activity claim) admin tokens are rejected
const OAUTH_STATE_TTL_SECONDS = 10 * 60; // 10 minutes

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  avatarUrl?: string;
  role: 'customer' | 'admin';
  exp: number;
  iat?: number; // issued-at (admin v2)
  act?: number; // last-activity (admin v2, refreshed on admin API calls)
  v?: number; // token version (admin v2)
}

const isProd = process.env.NODE_ENV === 'production';

// Ephemeral random secret for local development only; production strictly requires AUTH_SECRET
const DEV_EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getAuthSecret(): Buffer {
  const raw = (process.env.AUTH_SECRET || '').trim();
  if (isProd) {
    if (raw.length < 32) {
      throw new Error('CRITICAL: AUTH_SECRET (>= 32 chars) must be configured in production.');
    }
    return Buffer.from(raw, 'utf8');
  }
  return Buffer.from(raw.length >= 32 ? raw : DEV_EPHEMERAL_SECRET, 'utf8');
}

export function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const ADMIN_SALT = crypto.randomBytes(16);
let cachedAdminEmail = '';
let cachedAdminHash: Buffer | null = null;

export function verifyAdminCredentials(email: string, password: string): boolean {
  const configuredEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const configuredPassword = process.env.ADMIN_PASSWORD || '';
  if (!configuredEmail || !configuredPassword || configuredPassword.length < 8) {
    return false;
  }

  if (cachedAdminEmail !== configuredEmail || !cachedAdminHash) {
    cachedAdminEmail = configuredEmail;
    cachedAdminHash = crypto.scryptSync(configuredPassword, ADMIN_SALT, 64);
  }

  const candidateEmail = email.trim().toLowerCase();
  const candidateHash = crypto.scryptSync(password, ADMIN_SALT, 64);

  const emailMatch = safeEqualStrings(candidateEmail, configuredEmail);
  const passMatch = crypto.timingSafeEqual(candidateHash, cachedAdminHash);
  return emailMatch && passMatch;
}

type SessionClaims = Omit<SessionPayload, 'exp' | 'iat' | 'act' | 'v'>;

export function signSessionToken(
  payload: SessionClaims,
  preserve?: { iat: number; exp: number }
): string {
  const now = Math.floor(Date.now() / 1000);
  const full: SessionPayload =
    payload.role === 'admin'
      ? {
          ...payload,
          v: ADMIN_TOKEN_VERSION,
          iat: preserve?.iat ?? now,
          act: now,
          // Absolute 12h cap from login; activity refresh never extends it.
          exp: preserve?.exp ?? now + ADMIN_SESSION_TTL_SECONDS,
        }
      : { ...payload, iat: now, exp: now + SESSION_TTL_SECONDS };
  const body = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getAuthSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getAuthSecret())
      .update(body)
      .digest('base64url');
    if (!safeEqualStrings(sig, expectedSig)) return null;

    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!decoded || typeof decoded.exp !== 'number') return null;
    if (decoded.exp < Math.floor(Date.now() / 1000)) return null;
    if (decoded.role !== 'customer' && decoded.role !== 'admin') return null;
    if (!decoded.userId || !decoded.email) return null;
    if (decoded.role === 'admin') {
      const now = Math.floor(Date.now() / 1000);
      // Reject legacy 7-day admin tokens (no version/activity claims).
      if (decoded.v !== ADMIN_TOKEN_VERSION) return null;
      if (typeof decoded.iat !== 'number' || typeof decoded.act !== 'number') return null;
      if (decoded.iat > now + 60 || decoded.act < decoded.iat || decoded.act > now + 60) return null;
      if (decoded.exp - decoded.iat > ADMIN_SESSION_TTL_SECONDS + 60) return null;
      if (now - decoded.act > ADMIN_IDLE_TIMEOUT_SECONDS) return null; // idle timeout
    }
    return decoded;
  } catch {
    return null;
  }
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const pair of cookieHeader.split(';')) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    const val = pair.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function serializeCookie(
  name: string,
  value: string,
  maxAgeSeconds: number,
  sameSite: 'Lax' | 'Strict' = 'Lax'
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `SameSite=${sameSite}`,
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isProd) {
    parts.push('Secure');
  }
  return parts.join('; ');
}

export function sessionTtlSeconds(role: 'customer' | 'admin'): number {
  return role === 'admin' ? ADMIN_SESSION_TTL_SECONDS : SESSION_TTL_SECONDS;
}

export function setSessionCookie(res: Response, payload: SessionClaims): void {
  const token = signSessionToken(payload);
  res.append(
    'Set-Cookie',
    serializeCookie(SESSION_COOKIE_NAME, token, sessionTtlSeconds(payload.role), 'Lax')
  );
}

/**
 * Sliding idle window for admin: on admin API activity, re-issue the cookie
 * with act=now (throttled), keeping the original iat/exp absolute cap.
 */
export function refreshAdminActivityCookie(res: Response, session: SessionPayload): void {
  if (session.role !== 'admin' || typeof session.act !== 'number') return;
  const now = Math.floor(Date.now() / 1000);
  if (now - session.act < ADMIN_ACTIVITY_REFRESH_SECONDS) return;
  const remaining = session.exp - now;
  if (remaining <= 0) return;
  const token = signSessionToken(
    {
      userId: session.userId,
      email: session.email,
      name: session.name,
      avatarUrl: session.avatarUrl,
      role: 'admin',
    },
    { iat: session.iat ?? now, exp: session.exp }
  );
  res.append('Set-Cookie', serializeCookie(SESSION_COOKIE_NAME, token, remaining, 'Lax'));
  res.append(
    'Set-Cookie',
    serializeUiHintCookie(
      JSON.stringify({
        name: session.name,
        email: session.email,
        avatarUrl: session.avatarUrl,
        role: 'admin',
      }),
      remaining
    )
  );
}

export function clearSessionCookie(res: Response): void {
  res.append('Set-Cookie', serializeCookie(SESSION_COOKIE_NAME, '', 0, 'Lax'));
  res.append('Set-Cookie', serializeUiHintCookie('', 0));
}

/** Non-sensitive first-frame UI hint (name/email/avatar/role), readable by JS. */
export function serializeUiHintCookie(value: string, maxAgeSeconds: number): string {
  const parts = [
    `${UI_HINT_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isProd) parts.push('Secure');
  return parts.join('; ');
}

export function setUiHintCookie(
  res: Response,
  payload: { name: string; email: string; avatarUrl?: string; role: 'customer' | 'admin' }
): void {
  res.append(
    'Set-Cookie',
    serializeUiHintCookie(JSON.stringify(payload), sessionTtlSeconds(payload.role))
  );
}

export function createOAuthStateCookie(res: Response, returnTo: string): string {
  const nonce = crypto.randomBytes(32).toString('hex');
  const safeReturnTo = sanitizeRelativeRedirect(returnTo);
  const raw = JSON.stringify({ nonce, returnTo: safeReturnTo });
  const encoded = Buffer.from(raw, 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getAuthSecret()).update(encoded).digest('base64url');
  res.append(
    'Set-Cookie',
    serializeCookie(OAUTH_STATE_COOKIE_NAME, `${encoded}.${sig}`, OAUTH_STATE_TTL_SECONDS, 'Lax')
  );
  return nonce;
}

export function consumeOAuthStateCookie(
  req: Request,
  res: Response,
  queryState: string
): { ok: boolean; returnTo: string } {
  res.append('Set-Cookie', serializeCookie(OAUTH_STATE_COOKIE_NAME, '', 0, 'Lax'));
  const cookies = parseCookies(req.headers.cookie);
  const cookieVal = cookies[OAUTH_STATE_COOKIE_NAME];
  if (!cookieVal || !queryState) return { ok: false, returnTo: '/' };

  const parts = cookieVal.split('.');
  if (parts.length !== 2) return { ok: false, returnTo: '/' };
  const [encoded, sig] = parts;

  try {
    const expectedSig = crypto
      .createHmac('sha256', getAuthSecret())
      .update(encoded)
      .digest('base64url');
    if (!safeEqualStrings(sig, expectedSig)) return { ok: false, returnTo: '/' };

    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as {
      nonce: string;
      returnTo: string;
    };
    if (!parsed.nonce || !safeEqualStrings(parsed.nonce, queryState)) {
      return { ok: false, returnTo: '/' };
    }
    return { ok: true, returnTo: sanitizeRelativeRedirect(parsed.returnTo) };
  } catch {
    return { ok: false, returnTo: '/' };
  }
}

/**
 * Strict relative-path validator to prevent Open Redirect vulnerabilities.
 */
export function sanitizeRelativeRedirect(input: string | undefined): string {
  const candidate = (input || '/').trim();
  if (
    candidate.startsWith('/') &&
    !candidate.startsWith('//') &&
    !candidate.includes('\\') &&
    !candidate.includes('://') &&
    !/[\r\n\0]/.test(candidate)
  ) {
    return candidate;
  }
  return '/';
}

export function getRequestSession(req: Request): SessionPayload | null {
  const cookies = parseCookies(req.headers.cookie);
  return verifySessionToken(cookies[SESSION_COOKIE_NAME]);
}

/**
 * HTTP Security Headers Middleware (CSP, HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy)
 */
export function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' https://connect.facebook.net https://www.googletagmanager.com",
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      "img-src 'self' data: https:",
      "connect-src 'self' https://www.google-analytics.com https://region1.google-analytics.com",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self' https://accounts.google.com",
      "object-src 'none'",
    ].join('; ')
  );
  if (isProd) {
    res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload');
  }
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()'
  );
  next();
}

/**
 * CSRF Defense-in-Depth: Strict Origin vs Host / ALLOWED_ORIGIN check on state-changing requests.
 */
export function verifySameOriginMiddleware(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }

  const originHeader = req.headers.origin;
  const refererHeader = req.headers.referer;
  const hostHeader = (req.headers['x-forwarded-host'] as string) || req.headers.host || '';
  const allowedOriginEnv = (process.env.ALLOWED_ORIGIN || process.env.APP_URL || '').trim();

  let sourceOrigin = '';
  if (originHeader) {
    sourceOrigin = originHeader;
  } else if (refererHeader) {
    try {
      sourceOrigin = new URL(refererHeader).origin;
    } catch {
      sourceOrigin = '';
    }
  }

  if (!sourceOrigin) {
    res.status(403).json({ ok: false, error: 'Forbidden: Missing Origin header (CSRF protection).' });
    return;
  }

  try {
    const parsedSource = new URL(sourceOrigin);
    const hostMatches = hostHeader && parsedSource.host.toLowerCase() === hostHeader.toLowerCase();
    let envMatches = false;
    if (allowedOriginEnv) {
      try {
        envMatches = parsedSource.origin.toLowerCase() === new URL(allowedOriginEnv).origin.toLowerCase();
      } catch {
        envMatches = false;
      }
    }

    if (!hostMatches && !envMatches) {
      res.status(403).json({ ok: false, error: 'Forbidden: Cross-origin state mutation blocked.' });
      return;
    }
    next();
  } catch {
    res.status(403).json({ ok: false, error: 'Forbidden: Invalid Origin header.' });
  }
}

/**
 * Sliding-Window IP Rate Limiter (DoS & Brute-Force Defense)
 */
export function createRateLimiter(opts: { windowMs: number; max: number; message: string }) {
  const hits = new Map<string, number[]>();

  // Periodic memory cleanup
  setInterval(() => {
    const cutoff = Date.now() - opts.windowMs;
    for (const [key, timestamps] of hits.entries()) {
      const valid = timestamps.filter((t) => t > cutoff);
      if (valid.length === 0) hits.delete(key);
      else hits.set(key, valid);
    }
  }, Math.max(30_000, opts.windowMs)).unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    // req.ip respects 'trust proxy' (1 hop in server/index.ts): Express takes the
    // IP appended by our own proxy, not a client-supplied x-forwarded-for entry.
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const cutoff = now - opts.windowMs;
    const prev = (hits.get(ip) || []).filter((t) => t > cutoff);

    if (prev.length >= opts.max) {
      res.status(429).json({ ok: false, error: opts.message });
      return;
    }
    prev.push(now);
    hits.set(ip, prev);
    next();
  };
}
