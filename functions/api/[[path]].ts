// CHAIR ANGAN — Cloudflare Pages Functions API (Neon serverless PostgreSQL)
// Port of server/index.ts (Express) to the Workers runtime: same routes,
// same response shapes, same cookie names. Courier env vars are optional —
// when they are unset, courier booking returns a clear error and manual /
// Own Delivery tracking still works.
import { neon } from '@neondatabase/serverless';
import { z } from 'zod';
import { INITIAL_CMS_STATE } from '../../src/data/seedData';
import type { CmsState, CourierPartner, Order } from '../../src/types/cms';
import { computeOrderTotals } from '../../src/utils/commerce';
import { sanitizeRichHtml, sanitizeSafeImageSrc } from '../../src/utils/security';
import { generateInvoicePdf } from '../../shared/invoicePdf';

export interface Env {
  DATABASE_URL?: string;
  AUTH_SECRET?: string;
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
  APP_URL?: string;
  ALLOWED_ORIGIN?: string;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  META_PIXEL_ID?: string;
  META_CAPI_ACCESS_TOKEN?: string;
  // Optional courier credentials (intentionally not set on Cloudflare yet)
  STEADFAST_API_KEY?: string;
  STEADFAST_SECRET_KEY?: string;
  PATHAO_CLIENT_ID?: string;
  PATHAO_CLIENT_SECRET?: string;
  PATHAO_USERNAME?: string;
  PATHAO_PASSWORD?: string;
  PATHAO_STORE_ID?: string;
  REDX_API_TOKEN?: string;
}

interface PagesContext {
  request: Request;
  env: Env;
}

interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  avatarUrl?: string;
  role: 'customer' | 'admin';
  exp: number;
  iat?: number;
  act?: number;
  v?: number;
}

const SESSION_COOKIE_NAME = 'chair_angan_session';
const OAUTH_STATE_COOKIE_NAME = 'chair_angan_oauth_state';
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60; // customer: 7 days
const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60; // admin: 12 hours absolute
const ADMIN_IDLE_TIMEOUT_SECONDS = 30 * 60; // admin: 30 min inactivity
const ADMIN_ACTIVITY_REFRESH_SECONDS = 60;
const ADMIN_TOKEN_VERSION = 2; // v1 (7-day) admin tokens are rejected
const OAUTH_STATE_TTL_SECONDS = 10 * 60;
const MAX_BODY_BYTES = 6_000_000;

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// ---------------------------------------------------------------------------
// Response helpers
// ---------------------------------------------------------------------------
function securityHeaders(): Record<string, string> {
  return {
    'Content-Security-Policy': [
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
    ].join('; '),
    'Strict-Transport-Security': 'max-age=63072000; includeSubDomains; preload',
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy':
      'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  };
}

function jsonResponse(
  data: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
  cookies: string[] = []
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...securityHeaders(),
    ...extraHeaders,
  });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(JSON.stringify(data), { status, headers });
}

function redirectResponse(location: string, cookies: string[] = []): Response {
  const headers = new Headers({ Location: location, ...securityHeaders() });
  for (const cookie of cookies) headers.append('Set-Cookie', cookie);
  return new Response(null, { status: 302, headers });
}

async function parseJsonBody(request: Request): Promise<Record<string, unknown>> {
  const declared = Number(request.headers.get('content-length') || '0');
  if (declared > MAX_BODY_BYTES) throw new HttpError(413, 'Request body too large.');
  const text = await request.text();
  if (text.length > MAX_BODY_BYTES) throw new HttpError(413, 'Request body too large.');
  if (!text.trim()) return {};
  try {
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    throw new HttpError(400, 'Invalid JSON body.');
  }
}

// ---------------------------------------------------------------------------
// Crypto / cookies (Web Crypto — no Node APIs)
// ---------------------------------------------------------------------------
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(value: string): Uint8Array {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (value.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function timingSafeEqual(a: string, b: string): boolean {
  const bufA = encoder.encode(a);
  const bufB = encoder.encode(b);
  if (bufA.length !== bufB.length) return false;
  let diff = 0;
  for (let i = 0; i < bufA.length; i++) diff |= bufA[i] ^ bufB[i];
  return diff === 0;
}

async function hmacBase64Url(secret: string, body: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(body));
  return bytesToBase64Url(new Uint8Array(sig));
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function getAuthSecret(env: Env): string {
  const raw = (env.AUTH_SECRET || '').trim();
  if (raw.length < 32) {
    throw new HttpError(500, 'AUTH_SECRET (>= 32 chars) is not configured.');
  }
  return raw;
}

function parseCookies(request: Request): Record<string, string> {
  const result: Record<string, string> = {};
  const header = request.headers.get('cookie') || '';
  for (const pair of header.split(';')) {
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

function serializeCookie(name: string, value: string, maxAgeSeconds: number): string {
  return [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
    'Secure',
  ].join('; ');
}

type SessionClaims = Omit<SessionPayload, 'exp' | 'iat' | 'act' | 'v'>;

function sessionTtlSeconds(role: 'customer' | 'admin'): number {
  return role === 'admin' ? ADMIN_SESSION_TTL_SECONDS : SESSION_TTL_SECONDS;
}

async function signSessionToken(
  env: Env,
  payload: SessionClaims,
  preserve?: { iat: number; exp: number }
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const full: SessionPayload =
    payload.role === 'admin'
      ? {
          ...payload,
          v: ADMIN_TOKEN_VERSION,
          iat: preserve?.iat ?? now,
          act: now,
          exp: preserve?.exp ?? now + ADMIN_SESSION_TTL_SECONDS,
        }
      : { ...payload, iat: now, exp: now + SESSION_TTL_SECONDS };
  const body = bytesToBase64Url(encoder.encode(JSON.stringify(full)));
  const sig = await hmacBase64Url(getAuthSecret(env), body);
  return `${body}.${sig}`;
}

const UI_HINT_COOKIE_NAME = 'chair_angan_ui_hint';

function serializeUiHintCookie(value: string, maxAgeSeconds: number): string {
  return [
    `${UI_HINT_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'SameSite=Lax',
    `Max-Age=${maxAgeSeconds}`,
    'Secure',
  ].join('; ');
}

function uiHintCookie(payload: {
  name: string;
  email: string;
  avatarUrl?: string;
  role: 'customer' | 'admin';
}): string {
  return serializeUiHintCookie(JSON.stringify(payload), sessionTtlSeconds(payload.role));
}

function clearUiHintCookie(): string {
  return serializeUiHintCookie('', 0);
}

async function sessionCookie(env: Env, payload: SessionClaims): Promise<string> {
  return serializeCookie(
    SESSION_COOKIE_NAME,
    await signSessionToken(env, payload),
    sessionTtlSeconds(payload.role)
  );
}

// Refreshed admin-activity cookies collected per request, appended by the
// handleApiRequest wrapper (handlers return bare Responses).
const pendingRefreshCookies = new WeakMap<Request, string[]>();

async function refreshAdminActivityCookie(
  request: Request,
  env: Env,
  session: SessionPayload
): Promise<void> {
  if (session.role !== 'admin' || typeof session.act !== 'number') return;
  const now = Math.floor(Date.now() / 1000);
  if (now - session.act < ADMIN_ACTIVITY_REFRESH_SECONDS) return;
  const remaining = session.exp - now;
  if (remaining <= 0) return;
  const token = await signSessionToken(
    env,
    {
      userId: session.userId,
      email: session.email,
      name: session.name,
      avatarUrl: session.avatarUrl,
      role: 'admin',
    },
    { iat: session.iat ?? now, exp: session.exp }
  );
  const cookies = pendingRefreshCookies.get(request) || [];
  cookies.push(serializeCookie(SESSION_COOKIE_NAME, token, remaining));
  cookies.push(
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
  pendingRefreshCookies.set(request, cookies);
}

function clearSessionCookie(): string {
  return serializeCookie(SESSION_COOKIE_NAME, '', 0);
}

async function getRequestSession(request: Request, env: Env): Promise<SessionPayload | null> {
  const token = parseCookies(request)[SESSION_COOKIE_NAME];
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  try {
    const expected = await hmacBase64Url(getAuthSecret(env), parts[0]);
    if (!timingSafeEqual(parts[1], expected)) return null;
    const decoded = JSON.parse(decoder.decode(base64UrlToBytes(parts[0]))) as SessionPayload;
    if (!decoded || typeof decoded.exp !== 'number') return null;
    if (decoded.exp < Math.floor(Date.now() / 1000)) return null;
    if (decoded.role !== 'customer' && decoded.role !== 'admin') return null;
    if (!decoded.userId || !decoded.email) return null;
    if (decoded.role === 'admin') {
      const now = Math.floor(Date.now() / 1000);
      if (decoded.v !== ADMIN_TOKEN_VERSION) return null; // reject legacy 7-day admin tokens
      if (typeof decoded.iat !== 'number' || typeof decoded.act !== 'number') return null;
      if (decoded.iat > now + 60 || decoded.act < decoded.iat || decoded.act > now + 60) return null;
      if (decoded.exp - decoded.iat > ADMIN_SESSION_TTL_SECONDS + 60) return null;
      if (now - decoded.act > ADMIN_IDLE_TIMEOUT_SECONDS) return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function sanitizeRelativeRedirect(input: string | null | undefined): string {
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

async function createOAuthStateCookie(
  env: Env,
  returnTo: string
): Promise<{ cookie: string; nonce: string }> {
  const nonceBytes = new Uint8Array(32);
  crypto.getRandomValues(nonceBytes);
  const nonce = [...nonceBytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  const encoded = bytesToBase64Url(
    encoder.encode(JSON.stringify({ nonce, returnTo: sanitizeRelativeRedirect(returnTo) }))
  );
  const sig = await hmacBase64Url(getAuthSecret(env), encoded);
  return {
    cookie: serializeCookie(OAUTH_STATE_COOKIE_NAME, `${encoded}.${sig}`, OAUTH_STATE_TTL_SECONDS),
    nonce,
  };
}

async function consumeOAuthStateCookie(
  request: Request,
  env: Env,
  queryState: string
): Promise<{ ok: boolean; returnTo: string; clearCookie: string }> {
  const clearCookie = serializeCookie(OAUTH_STATE_COOKIE_NAME, '', 0);
  const cookieVal = parseCookies(request)[OAUTH_STATE_COOKIE_NAME];
  if (!cookieVal || !queryState) return { ok: false, returnTo: '/', clearCookie };
  const parts = cookieVal.split('.');
  if (parts.length !== 2) return { ok: false, returnTo: '/', clearCookie };
  try {
    const expected = await hmacBase64Url(getAuthSecret(env), parts[0]);
    if (!timingSafeEqual(parts[1], expected)) return { ok: false, returnTo: '/', clearCookie };
    const parsed = JSON.parse(decoder.decode(base64UrlToBytes(parts[0]))) as {
      nonce: string;
      returnTo: string;
    };
    if (!parsed.nonce || !timingSafeEqual(parsed.nonce, queryState)) {
      return { ok: false, returnTo: '/', clearCookie };
    }
    return { ok: true, returnTo: sanitizeRelativeRedirect(parsed.returnTo), clearCookie };
  } catch {
    return { ok: false, returnTo: '/', clearCookie };
  }
}

async function verifyAdminCredentials(env: Env, email: string, password: string): Promise<boolean> {
  const configuredEmail = (env.ADMIN_EMAIL || '').trim().toLowerCase();
  const configuredPassword = env.ADMIN_PASSWORD || '';
  if (!configuredEmail || configuredPassword.length < 8) return false;
  const [candidateEmailHash, configuredEmailHash, candidatePassHash, configuredPassHash] =
    await Promise.all([
      sha256Hex(email.trim().toLowerCase()),
      sha256Hex(configuredEmail),
      sha256Hex(password),
      sha256Hex(configuredPassword),
    ]);
  return (
    timingSafeEqual(candidateEmailHash, configuredEmailHash) &&
    timingSafeEqual(candidatePassHash, configuredPassHash)
  );
}

function randomInt(min: number, maxExclusive: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return min + (buf[0] % (maxExclusive - min));
}

// ---------------------------------------------------------------------------
// Rate limiting + same-origin (best-effort per isolate, like the Express Map)
// ---------------------------------------------------------------------------
const rateBuckets = new Map<string, number[]>();

function rateLimitOk(request: Request, bucket: string, windowMs: number, max: number): boolean {
  const ip =
    request.headers.get('cf-connecting-ip') ||
    (request.headers.get('x-forwarded-for') || '').split(',')[0]?.trim() ||
    'unknown';
  const key = `${bucket}:${ip}`;
  const now = Date.now();
  const cutoff = now - windowMs;
  const prev = (rateBuckets.get(key) || []).filter((t) => t > cutoff);
  if (prev.length >= max) {
    rateBuckets.set(key, prev);
    return false;
  }
  prev.push(now);
  rateBuckets.set(key, prev);
  if (rateBuckets.size > 5000) rateBuckets.clear();
  return true;
}

function verifySameOrigin(request: Request, env: Env): boolean {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  const originHeader = request.headers.get('origin');
  const refererHeader = request.headers.get('referer');
  let sourceOrigin = '';
  if (originHeader) sourceOrigin = originHeader;
  else if (refererHeader) {
    try {
      sourceOrigin = new URL(refererHeader).origin;
    } catch {
      sourceOrigin = '';
    }
  }
  if (!sourceOrigin) return false;
  try {
    const parsedSource = new URL(sourceOrigin);
    const requestOrigin = new URL(request.url).origin;
    if (parsedSource.origin.toLowerCase() === requestOrigin.toLowerCase()) return true;
    const allowed = (env.ALLOWED_ORIGIN || env.APP_URL || '').trim();
    if (allowed) {
      return parsedSource.origin.toLowerCase() === new URL(allowed).origin.toLowerCase();
    }
    return false;
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// Neon database
// ---------------------------------------------------------------------------
type Sql = ReturnType<typeof neon>;

function isDatabaseConfigured(env: Env): boolean {
  return Boolean((env.DATABASE_URL || '').trim());
}

function getSql(env: Env): Sql {
  const connectionString = (env.DATABASE_URL || '').trim();
  if (!connectionString) throw new HttpError(503, 'DATABASE_URL is not configured.');
  return neon(connectionString);
}

async function queryRows<T = Record<string, unknown>>(
  sql: Sql,
  text: string,
  params: unknown[] = []
): Promise<T[]> {
  const rows = await sql.query(text, params as never[]);
  return rows as T[];
}

// Mirrors neon/schema.sql — run idempotently once per isolate so a fresh
// Neon project works even before the schema is pasted into the SQL editor.
const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS chair_angan_users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    google_sub TEXT UNIQUE,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    avatar_url TEXT,
    phone TEXT,
    default_division TEXT DEFAULT 'Dhaka',
    default_district TEXT DEFAULT 'Dhaka',
    default_upazila TEXT DEFAULT 'Jatrabari',
    default_address TEXT DEFAULT '',
    role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    email_verified BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS chair_angan_cms_documents (
    key TEXT PRIMARY KEY,
    payload JSONB NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS chair_angan_orders (
    id TEXT PRIMARY KEY,
    user_id UUID REFERENCES chair_angan_users(id) ON DELETE SET NULL,
    customer_email TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    division TEXT NOT NULL,
    district TEXT NOT NULL,
    upazila TEXT NOT NULL,
    address TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    subtotal_bdt INTEGER NOT NULL DEFAULT 0 CHECK (subtotal_bdt >= 0),
    discount_bdt INTEGER NOT NULL DEFAULT 0 CHECK (discount_bdt >= 0),
    delivery_fee_bdt INTEGER NOT NULL DEFAULT 0 CHECK (delivery_fee_bdt >= 0),
    total_bdt INTEGER NOT NULL DEFAULT 0 CHECK (total_bdt >= 0),
    coupon_code TEXT,
    payment_method TEXT NOT NULL DEFAULT 'COD',
    payment_trx_id TEXT UNIQUE,
    status TEXT NOT NULL DEFAULT 'Pending' CHECK (
      status IN ('Pending', 'Confirmed', 'Packed', 'Shipped', 'Delivered', 'Cancelled', 'Returned')
    ),
    risk_level TEXT NOT NULL DEFAULT 'Low' CHECK (risk_level IN ('Low', 'Medium', 'High Risk')),
    risk_reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
    courier_partner TEXT,
    courier_tracking_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  'CREATE INDEX IF NOT EXISTS idx_ca_orders_user_id ON chair_angan_orders(user_id, created_at DESC)',
  'CREATE INDEX IF NOT EXISTS idx_ca_orders_email ON chair_angan_orders(LOWER(customer_email), created_at DESC)',
  'CREATE INDEX IF NOT EXISTS idx_ca_orders_phone ON chair_angan_orders(phone)',
  'CREATE INDEX IF NOT EXISTS idx_ca_orders_status ON chair_angan_orders(status, created_at DESC)',
  `CREATE TABLE IF NOT EXISTS chair_angan_blocked_phones (
    id TEXT PRIMARY KEY,
    phone TEXT UNIQUE NOT NULL,
    reason TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  `CREATE TABLE IF NOT EXISTS chair_angan_contact_messages (
    id TEXT PRIMARY KEY,
    user_id UUID REFERENCES chair_angan_users(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    phone TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`,
  'CREATE INDEX IF NOT EXISTS idx_ca_contact_messages_created ON chair_angan_contact_messages(created_at DESC)',
];

// Boolean only — never cache a Promise across requests. With Cloudflare's
// handle_cross_request_promise_resolution flag, awaiting a promise created
// by an earlier (ended) request throws, which broke order creation on
// reused isolates. Each request runs its own check until the schema is
// confirmed ready, then later requests skip it via this flag.
let schemaReady = false;

const REQUIRED_TABLES = [
  'chair_angan_users',
  'chair_angan_cms_documents',
  'chair_angan_orders',
  'chair_angan_blocked_phones',
  'chair_angan_contact_messages',
] as const;

async function ensureDatabaseSchema(env: Env): Promise<void> {
  if (!isDatabaseConfigured(env) || schemaReady) return;
  const sql = getSql(env);
  try {
    const rows = await queryRows<{ tablename: string }>(
      sql,
      `SELECT tablename FROM pg_tables
        WHERE schemaname = 'public'
          AND tablename IN ('chair_angan_users', 'chair_angan_cms_documents', 'chair_angan_orders', 'chair_angan_blocked_phones', 'chair_angan_contact_messages')`,
      []
    );
    const existing = new Set(rows.map((r) => r.tablename));
    if (REQUIRED_TABLES.every((t) => existing.has(t))) {
      schemaReady = true;
      return;
    }
  } catch (err) {
    console.error('schema check failed:', err instanceof Error ? err.message : String(err));
  }

  let allOk = true;
  for (const statement of SCHEMA_STATEMENTS) {
    try {
      await sql.query(statement, []);
    } catch (err) {
      allOk = false;
      console.error(
        `schema init statement failed (${statement.slice(0, 60)}...):`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  // One-time best-effort migration of public_catalog if previously stored in cms_documents
  try {
    await sql.query(
      `INSERT INTO chair_angan_cms_documents (key, payload, updated_at)
       SELECT key, payload, updated_at FROM cms_documents WHERE key = 'public_catalog'
       ON CONFLICT (key) DO NOTHING`,
      []
    );
  } catch {
    // Ignore if legacy cms_documents table does not exist
  }

  if (allOk) {
    schemaReady = true;
  }
}

type PublicCatalog = Omit<CmsState, 'orders' | 'blockedPhones' | 'contactMessages' | 'analyticsEvents'>;

async function loadPublicCatalog(env: Env): Promise<PublicCatalog> {
  if (!isDatabaseConfigured(env)) {
    const { orders: _o, blockedPhones: _b, contactMessages: _c, analyticsEvents: _a, ...pub } =
      INITIAL_CMS_STATE;
    void _o;
    void _b;
    void _c;
    void _a;
    return pub;
  }
  await ensureDatabaseSchema(env);
  const rows = await queryRows<{ payload: Partial<CmsState> }>(
    getSql(env),
    'SELECT payload FROM chair_angan_cms_documents WHERE key = $1 LIMIT 1',
    ['public_catalog']
  );
  const stored = rows[0]?.payload || {};
  return {
    settings: {
      ...INITIAL_CMS_STATE.settings,
      ...(stored.settings || {}),
      theme: { ...INITIAL_CMS_STATE.settings.theme, ...(stored.settings?.theme || {}) },
      marketing: { ...INITIAL_CMS_STATE.settings.marketing, ...(stored.settings?.marketing || {}) },
    },
    navigation: stored.navigation || INITIAL_CMS_STATE.navigation,
    heroSlides: stored.heroSlides || INITIAL_CMS_STATE.heroSlides,
    splitBanners: stored.splitBanners || INITIAL_CMS_STATE.splitBanners,
    videoShowcase: stored.videoShowcase || INITIAL_CMS_STATE.videoShowcase,
    faqs: stored.faqs || INITIAL_CMS_STATE.faqs,
    homeSections: { ...INITIAL_CMS_STATE.homeSections, ...(stored.homeSections || {}) },
    builtInPages: { ...INITIAL_CMS_STATE.builtInPages, ...(stored.builtInPages || {}) },
    customPages: stored.customPages || INITIAL_CMS_STATE.customPages,
    categories: stored.categories || INITIAL_CMS_STATE.categories,
    products: stored.products || INITIAL_CMS_STATE.products,
    coupons: stored.coupons || INITIAL_CMS_STATE.coupons,
    mediaLibrary: stored.mediaLibrary || INITIAL_CMS_STATE.mediaLibrary,
  };
}

function getAppOrigin(request: Request, env: Env): string {
  const configured = (env.APP_URL || '').trim().replace(/\/$/, '');
  if (configured) return configured;
  return new URL(request.url).origin;
}

function mapOrderRow(r: Record<string, unknown>): Order {
  return {
    id: r.id as string,
    customerUserId: r.user_id as string,
    customerEmail: r.customer_email as string,
    customerName: r.customer_name as string,
    phone: r.phone as string,
    division: r.division as string,
    district: r.district as string,
    upazila: r.upazila as string,
    address: r.address as string,
    note: r.note as string,
    items: r.items as Order['items'],
    subtotalBdt: Number(r.subtotal_bdt),
    discountBdt: Number(r.discount_bdt),
    deliveryFeeBdt: Number(r.delivery_fee_bdt),
    totalBdt: Number(r.total_bdt),
    couponCode: (r.coupon_code as string) || undefined,
    paymentMethod: 'COD',
    status: r.status as Order['status'],
    riskLevel: r.risk_level as Order['riskLevel'],
    riskReasons: (r.risk_reasons as string[]) || [],
    courierPartner: (r.courier_partner as Order['courierPartner']) || undefined,
    courierTrackingId: (r.courier_tracking_id as string) || undefined,
    createdAt: new Date(r.created_at as string).toISOString(),
    updatedAt: new Date(r.updated_at as string).toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Validation schemas (identical to server/index.ts)
// ---------------------------------------------------------------------------
const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

function normalizeBdPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('8801') && digits.length === 13) return digits.slice(2);
  return digits;
}

const AdminLoginSchema = z.object({
  email: z.string().email().max(160),
  password: z.string().min(8).max(200),
});

const OrderSubmissionSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .transform(normalizeBdPhone)
    .refine((val) => BD_PHONE_REGEX.test(val), 'Invalid 11-digit Bangladesh mobile number'),
  division: z.string().trim().min(2).max(60),
  district: z.string().trim().min(2).max(60),
  upazila: z.string().trim().min(2).max(80),
  address: z.string().trim().min(6).max(400),
  note: z.string().trim().max(400).optional().default(''),
  couponCode: z.string().trim().max(40).optional().default(''),
  paymentTrxId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{6,40}$/)
    .optional(),
  honeypot: z.string().max(200).optional().default(''),
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1).max(80),
        variantId: z.string().trim().max(80).optional(),
        quantity: z.number().int().min(1).max(20),
      })
    )
    .min(1)
    .max(30),
});

const ProfileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .transform(normalizeBdPhone)
    .refine((val) => val === '' || BD_PHONE_REGEX.test(val), 'Invalid BD mobile number'),
  division: z.string().trim().max(60),
  district: z.string().trim().max(60),
  upazila: z.string().trim().max(80),
  address: z.string().trim().max(400),
});

const ContactSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z
    .string()
    .transform(normalizeBdPhone)
    .refine((val) => BD_PHONE_REGEX.test(val), 'Invalid BD mobile number'),
  email: z.string().trim().email().max(160).or(z.literal('')).default(''),
  message: z.string().trim().min(3).max(2000),
});

const OrderStatusSchema = z.object({
  status: z.enum([
    'Pending',
    'Confirmed',
    'Packed',
    'Shipped',
    'Delivered',
    'Cancelled',
    'Returned',
  ]),
});


const AdminOrderEditSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  phone: z.string().transform(normalizeBdPhone).refine((v) => BD_PHONE_REGEX.test(v), 'Invalid BD mobile number'),
  division: z.string().trim().min(2).max(60),
  district: z.string().trim().min(2).max(60),
  upazila: z.string().trim().min(2).max(80),
  address: z.string().trim().min(6).max(400),
  note: z.string().trim().max(400).optional().default(''),
  status: OrderStatusSchema.shape.status,
  items: z.array(z.object({
    productId: z.string().trim().min(1).max(80),
    variantName: z.string().trim().max(120).optional(),
    quantity: z.number().int().min(1).max(20),
  })).min(1).max(30),
});

const BookCourierSchema = z.object({
  partner: z.enum(['Steadfast', 'Pathao', 'RedX', 'Own Delivery']),
  manualTrackingId: z.string().trim().max(80).optional(),
});

const BlockPhoneSchema = z.object({
  phone: z
    .string()
    .transform(normalizeBdPhone)
    .refine((val) => BD_PHONE_REGEX.test(val), 'Invalid BD mobile number'),
  reason: z.string().trim().min(2).max(200),
});

async function requireAuth(request: Request, env: Env): Promise<SessionPayload> {
  const session = await getRequestSession(request, env);
  if (!session) {
    throw new HttpError(401, 'অনুগ্রহ করে প্রথমে Google দিয়ে সাইন ইন করুন।');
  }
  return session;
}

async function requireAdmin(request: Request, env: Env): Promise<SessionPayload> {
  const session = await getRequestSession(request, env);
  if (!session || session.role !== 'admin') {
    throw new HttpError(403, 'Forbidden: Administrator access required.');
  }
  await refreshAdminActivityCookie(request, env, session);
  return session;
}

// ---------------------------------------------------------------------------
// Handlers
// ---------------------------------------------------------------------------
function handleHealth(env: Env): Response {
  return jsonResponse({
    ok: true,
    backend: true,
    dbConfigured: isDatabaseConfigured(env),
    googleOAuthConfigured: Boolean(
      (env.GOOGLE_CLIENT_ID || '').trim() && (env.GOOGLE_CLIENT_SECRET || '').trim()
    ),
  });
}

async function handleAuthMe(request: Request, env: Env): Promise<Response> {
  const session = await getRequestSession(request, env);
  if (session) await refreshAdminActivityCookie(request, env, session);
  if (!session) return jsonResponse({ ok: true, user: null });

  if (isDatabaseConfigured(env) && session.userId !== 'env-admin') {
    try {
      await ensureDatabaseSchema(env);
      const sql = getSql(env);
      const resolvedId = await ensureSessionUserRow(sql, session);
      const rows = resolvedId
        ? await queryRows(
            sql,
            `SELECT id, email, name, avatar_url, phone, default_division, default_district, default_upazila, default_address, role, email_verified
             FROM chair_angan_users WHERE id = $1 LIMIT 1`,
            [resolvedId]
          )
        : [];
      if (rows[0]) {
        const u = rows[0];
        return jsonResponse({
          ok: true,
          user: {
            id: u.id,
            email: u.email,
            name: u.name,
            avatarUrl: u.avatar_url || undefined,
            phone: u.phone || '',
            division: u.default_division || 'Dhaka',
            district: u.default_district || 'Dhaka',
            upazila: u.default_upazila || 'Jatrabari',
            address: u.default_address || '',
            role: u.role,
            isGoogleVerified: Boolean(u.email_verified),
          },
        });
      }
    } catch {
      // Fall back to verified session claims
    }
  }

  return jsonResponse({
    ok: true,
    user: {
      id: session.userId,
      email: session.email,
      name: session.name,
      avatarUrl: session.avatarUrl,
      phone: '',
      division: 'Dhaka',
      district: 'Dhaka',
      upazila: 'Jatrabari',
      address: '',
      role: session.role,
      isGoogleVerified: true,
    },
  });
}

async function handleGoogleStart(request: Request, env: Env): Promise<Response> {
  const clientId = (env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (env.GOOGLE_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) {
    return jsonResponse(
      { ok: false, error: 'Google OAuth is not configured on this server.' },
      503
    );
  }
  const url = new URL(request.url);
  const returnTo = sanitizeRelativeRedirect(url.searchParams.get('returnTo'));
  const { cookie, nonce } = await createOAuthStateCookie(env, returnTo);
  const redirectUri = `${getAppOrigin(request, env)}/api/auth/google/callback`;

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', nonce);
  authUrl.searchParams.set('prompt', 'select_account');

  return redirectResponse(authUrl.toString(), [cookie]);
}

async function handleGoogleCallback(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const code = url.searchParams.get('code') || '';
  const queryState = url.searchParams.get('state') || '';

  const stateCheck = await consumeOAuthStateCookie(request, env, queryState);
  if (!stateCheck.ok || !code) {
    return redirectResponse('/?auth_error=invalid_oauth_state', [stateCheck.clearCookie]);
  }

  const clientId = (env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (env.GOOGLE_CLIENT_SECRET || '').trim();
  const redirectUri = `${getAppOrigin(request, env)}/api/auth/google/callback`;

  let stage = 'token_exchange';
  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    if (!tokenRes.ok) {
      return redirectResponse('/?auth_error=oauth_token_exchange_failed', [stateCheck.clearCookie]);
    }
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return redirectResponse('/?auth_error=missing_access_token', [stateCheck.clearCookie]);
    }

    stage = 'userinfo';
    const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!profileRes.ok) {
      return redirectResponse('/?auth_error=userinfo_failed', [stateCheck.clearCookie]);
    }
    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!profile.sub || !profile.email || profile.email_verified !== true) {
      return redirectResponse('/?auth_error=unverified_google_email', [stateCheck.clearCookie]);
    }

    const normalizedEmail = profile.email.trim().toLowerCase();
    const configuredAdminEmail = (env.ADMIN_EMAIL || '').trim().toLowerCase();
    const assignedRole: 'customer' | 'admin' =
      configuredAdminEmail && normalizedEmail === configuredAdminEmail ? 'admin' : 'customer';

    let userId: string = crypto.randomUUID();
    const displayName = (profile.name || normalizedEmail.split('@')[0]).slice(0, 120);
    const avatarUrl =
      profile.picture && profile.picture.startsWith('https://') ? profile.picture : undefined;

    stage = 'user_upsert';
    if (isDatabaseConfigured(env)) {
      await ensureDatabaseSchema(env);
      const rows = await queryRows<{ id: string; role: 'customer' | 'admin' }>(
        getSql(env),
        `INSERT INTO chair_angan_users (google_sub, email, name, avatar_url, role, email_verified, updated_at)
         VALUES ($1, $2, $3, $4, $5, true, NOW())
         ON CONFLICT (email) DO UPDATE
           SET google_sub = EXCLUDED.google_sub,
               name = EXCLUDED.name,
               avatar_url = COALESCE(EXCLUDED.avatar_url, chair_angan_users.avatar_url),
               role = EXCLUDED.role,
               email_verified = true,
               updated_at = NOW()
         RETURNING id, role`,
        [profile.sub, normalizedEmail, displayName, avatarUrl || null, assignedRole]
      );
      if (rows[0]) userId = rows[0].id;
    }

    stage = 'session_cookie';
    const cookie = await sessionCookie(env, {
      userId,
      email: normalizedEmail,
      name: displayName,
      avatarUrl,
      role: assignedRole,
    });
    const hint = uiHintCookie({
      name: displayName,
      email: normalizedEmail,
      avatarUrl,
      role: assignedRole,
    });
    return redirectResponse(stateCheck.returnTo, [stateCheck.clearCookie, cookie, hint]);
  } catch (err) {
    console.error(
      `oauth callback failed at ${stage}:`,
      err instanceof Error ? err.message : String(err)
    );
    return redirectResponse('/?auth_error=oauth_unexpected_error', [stateCheck.clearCookie]);
  }
}

async function handleAdminLogin(request: Request, env: Env): Promise<Response> {
  const body = await parseJsonBody(request);
  const parsed = AdminLoginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ ok: false, error: 'Invalid email or password format.' }, 400);
  }
  const ok = await verifyAdminCredentials(env, parsed.data.email, parsed.data.password);
  if (!ok) {
    return jsonResponse({ ok: false, error: 'Invalid administrator credentials.' }, 401);
  }
  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  const cookie = await sessionCookie(env, {
    userId: 'env-admin',
    email: normalizedEmail,
    name: 'Administrator',
    role: 'admin',
  });
  return jsonResponse(
    {
      ok: true,
      user: { id: 'env-admin', email: normalizedEmail, name: 'Administrator', role: 'admin' },
    },
    200,
    {},
    [cookie]
  );
}

async function handleCmsPublic(env: Env): Promise<Response> {
  try {
    const publicCatalog = await loadPublicCatalog(env);
    return jsonResponse({ ok: true, catalog: publicCatalog });
  } catch (err) {
    console.error('cms/public failed:', err instanceof Error ? err.message : String(err));
    return jsonResponse({ ok: false, error: 'Failed to load catalog.' }, 500);
  }
}

async function handleAdminCmsPut(request: Request, env: Env): Promise<Response> {
  await requireAdmin(request, env);
  if (!isDatabaseConfigured(env)) {
    return jsonResponse({ ok: false, error: 'DATABASE_URL is not configured.' }, 503);
  }
  const body = await parseJsonBody(request);
  try {
    const raw = (body.catalog || {}) as Partial<CmsState>;

    const customPages = (raw.customPages || []).map((pg) => ({
      ...pg,
      bodyHtml: sanitizeRichHtml(pg.bodyHtml || ''),
      heroImageUrl: sanitizeSafeImageSrc(pg.heroImageUrl) || undefined,
      sections: (pg.sections || []).map((sec) => ({
        ...sec,
        bodyHtml: sanitizeRichHtml(sec.bodyHtml || ''),
        imageUrl: sanitizeSafeImageSrc(sec.imageUrl) || undefined,
      })),
    }));

    const safePayload = {
      settings: raw.settings,
      navigation: raw.navigation,
      heroSlides: (raw.heroSlides || []).map((s) => ({
        ...s,
        titleHtml: sanitizeRichHtml(s.titleHtml),
        subtitleHtml: sanitizeRichHtml(s.subtitleHtml),
      })),
      splitBanners: (raw.splitBanners || []).map((b) => ({
        ...b,
        titleHtml: sanitizeRichHtml(b.titleHtml),
        bodyHtml: sanitizeRichHtml(b.bodyHtml),
      })),
      videoShowcase: raw.videoShowcase,
      faqs: (raw.faqs || []).map((f) => ({
        ...f,
        answerHtml: sanitizeRichHtml(f.answerHtml),
      })),
      homeSections: raw.homeSections,
      builtInPages: raw.builtInPages
        ? {
            ...raw.builtInPages,
            aboutBodyHtml: sanitizeRichHtml(raw.builtInPages.aboutBodyHtml),
            contactIntroHtml: sanitizeRichHtml(raw.builtInPages.contactIntroHtml),
            privacyBodyHtml: sanitizeRichHtml(raw.builtInPages.privacyBodyHtml),
            termsBodyHtml: sanitizeRichHtml(raw.builtInPages.termsBodyHtml),
            deliveryReturnBodyHtml: sanitizeRichHtml(raw.builtInPages.deliveryReturnBodyHtml),
          }
        : undefined,
      customPages,
      categories: raw.categories,
      products: (raw.products || []).map((p) => ({
        ...p,
        descriptionHtml: sanitizeRichHtml(p.descriptionHtml),
      })),
      coupons: raw.coupons,
      mediaLibrary: (raw.mediaLibrary || []).filter(
        (m) => !m.url.toLowerCase().includes('.svg') && m.mimeType !== 'image/svg+xml'
      ),
    };

    await ensureDatabaseSchema(env);
    await queryRows(
      getSql(env),
      `INSERT INTO chair_angan_cms_documents (key, payload, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      ['public_catalog', JSON.stringify(safePayload)]
    );
    return jsonResponse({ ok: true });
  } catch (err) {
    if (err instanceof HttpError) throw err;
    return jsonResponse({ ok: false, error: 'Failed to persist CMS state.' }, 500);
  }
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function ensureSessionUserRow(sql: Sql, session: SessionPayload): Promise<string | null> {
  const emailLower = session.email.trim().toLowerCase();
  if (!emailLower) return null;

  if (UUID_RE.test(session.userId)) {
    const existing = await queryRows<{ id: string }>(
      sql,
      'SELECT id FROM chair_angan_users WHERE id = $1 LIMIT 1',
      [session.userId]
    );
    if (existing[0]?.id) return existing[0].id;
  }

  const upserted = await queryRows<{ id: string }>(
    sql,
    `INSERT INTO chair_angan_users (email, name, avatar_url, role, email_verified, updated_at)
     VALUES ($1, $2, $3, $4, true, NOW())
     ON CONFLICT (email) DO UPDATE
       SET name = EXCLUDED.name,
           updated_at = NOW()
     RETURNING id`,
    [
      emailLower,
      (session.name || emailLower.split('@')[0]).slice(0, 120),
      session.avatarUrl || null,
      session.role,
    ]
  );
  return upserted[0]?.id || null;
}

async function handleCreateOrder(request: Request, env: Env): Promise<Response> {
  const session = await getRequestSession(request, env); // null = guest checkout
  if (!isDatabaseConfigured(env)) {
    return jsonResponse({ ok: false, error: 'DATABASE_URL is not configured.' }, 503);
  }
  const body = await parseJsonBody(request);
  const parsed = OrderSubmissionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      { ok: false, error: parsed.error.issues[0]?.message || 'Invalid order details.' },
      400
    );
  }
  const data = parsed.data;
  if (data.honeypot && data.honeypot.trim().length > 0) {
    return jsonResponse({ ok: false, error: 'Automated submission rejected.' }, 400);
  }

  try {
    await ensureDatabaseSchema(env);
    const sql = getSql(env);

    const blockedCheck = await queryRows(
      sql,
      'SELECT reason FROM chair_angan_blocked_phones WHERE phone = $1 LIMIT 1',
      [data.phone]
    );
    if (blockedCheck.length > 0) {
      return jsonResponse(
        {
          ok: false,
          error:
            'এই নম্বর থেকে অর্ডার গ্রহণ সাময়িকভাবে বন্ধ রয়েছে। অনুগ্রহ করে হটলাইনে যোগাযোগ করুন।',
        },
        403
      );
    }

    const catalog = await loadPublicCatalog(env);
    const totals = computeOrderTotals(data.items, catalog.products, data.couponCode, catalog.coupons);
    if (totals.items.length === 0) {
      return jsonResponse({ ok: false, error: 'Selected products are unavailable.' }, 400);
    }

    // Guarantee a valid users.id row exists for this verified session (prevents FK failure after DB resets)
    const resolvedUserId = session ? await ensureSessionUserRow(sql, session) : null;

    const deliveryFeeBdt = 0;
    const authoritativeTotalBdt = Math.max(
      0,
      totals.subtotalBdt - totals.discountBdt + deliveryFeeBdt
    );
    const orderId = `CA-${Date.now().toString().slice(-6)}-${randomInt(10, 99)}`;
    const nowIso = new Date().toISOString();

    await queryRows(
      sql,
      `INSERT INTO chair_angan_orders (
        id, user_id, customer_email, customer_name, phone, division, district, upazila, address, note,
        items, subtotal_bdt, discount_bdt, delivery_fee_bdt, total_bdt, coupon_code, payment_method,
        payment_trx_id, status, risk_level, risk_reasons, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10,
        $11::jsonb, $12, $13, $14, $15, $16, 'COD',
        $17, 'Pending', 'Low', '[]'::jsonb, $18, $18
      )`,
      [
        orderId,
        resolvedUserId,
        session?.email.trim().toLowerCase() || '',
        data.customerName,
        data.phone,
        data.division,
        data.district,
        data.upazila,
        data.address,
        data.note,
        JSON.stringify(totals.items),
        totals.subtotalBdt,
        totals.discountBdt,
        deliveryFeeBdt,
        authoritativeTotalBdt,
        totals.appliedCoupon?.code || null,
        data.paymentTrxId || null,
        nowIso,
      ]
    );

    if (totals.appliedCoupon) {
      const updatedCoupons = catalog.coupons.map((c) =>
        c.id === totals.appliedCoupon!.id ? { ...c, usedCount: c.usedCount + 1 } : c
      );
      await queryRows(
        sql,
        `INSERT INTO chair_angan_cms_documents (key, payload, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
        ['public_catalog', JSON.stringify({ ...catalog, coupons: updatedCoupons })]
      );
    }

    if (resolvedUserId) {
      await queryRows(
        sql,
        `UPDATE chair_angan_users
         SET phone = $1, default_division = $2, default_district = $3, default_upazila = $4, default_address = $5, updated_at = NOW()
         WHERE id = $6`,
        [data.phone, data.division, data.district, data.upazila, data.address, resolvedUserId]
      );
    }

    const createdOrder: Order = {
      id: orderId,
      customerUserId: resolvedUserId || undefined,
      customerEmail: session?.email || '',
      customerName: data.customerName,
      phone: data.phone,
      division: data.division,
      district: data.district,
      upazila: data.upazila,
      address: data.address,
      note: data.note,
      items: totals.items,
      subtotalBdt: totals.subtotalBdt,
      discountBdt: totals.discountBdt,
      deliveryFeeBdt,
      totalBdt: authoritativeTotalBdt,
      couponCode: totals.appliedCoupon?.code,
      paymentMethod: 'COD',
      status: 'Pending',
      riskLevel: 'Low',
      riskReasons: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    sendServerPurchaseEvent(request, env, orderId, authoritativeTotalBdt);
    return jsonResponse({ ok: true, order: createdOrder }, 201);
  } catch (err) {
    console.error('order creation failed:', err instanceof Error ? err.message : String(err));
    const pgCode = (err as { code?: string })?.code;
    if (pgCode === '23505') {
      return jsonResponse({ ok: false, error: 'Duplicate transaction reference detected.' }, 409);
    }
    return jsonResponse(
      { ok: false, error: 'অর্ডার সম্পন্ন করা যায়নি। অনুগ্রহ করে তথ্য যাচাই করে আবার চেষ্টা করুন।' },
      500
    );
  }
}

async function handleMyOrders(request: Request, env: Env): Promise<Response> {
  const session = await requireAuth(request, env);
  if (!isDatabaseConfigured(env)) return jsonResponse({ ok: true, orders: [] });
  try {
    await ensureDatabaseSchema(env);
    const sql = getSql(env);
    const resolvedUserId = await ensureSessionUserRow(sql, session);
    const rows = await queryRows(
      sql,
      `SELECT id, user_id, customer_email, customer_name, phone, division, district, upazila, address, note,
              items, subtotal_bdt, discount_bdt, delivery_fee_bdt, total_bdt, coupon_code, payment_method,
              status, risk_level, risk_reasons, courier_partner, courier_tracking_id, created_at, updated_at
       FROM chair_angan_orders
       WHERE ($1::uuid IS NOT NULL AND user_id = $1::uuid)
          OR LOWER(customer_email) = LOWER($2)
       ORDER BY created_at DESC LIMIT 100`,
      [resolvedUserId, session.email.trim()]
    );
    return jsonResponse({ ok: true, orders: rows.map(mapOrderRow) });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to load orders.' }, 500);
  }
}

async function handleTrackOrderPublic(request: Request, env: Env): Promise<Response> {
  if (!isDatabaseConfigured(env)) return jsonResponse({ ok: true, order: null });
  const url = new URL(request.url);
  const rawId = (url.searchParams.get('id') || '').trim().toUpperCase();
  const normPhone = normalizeBdPhone(url.searchParams.get('phone') || '');
  if (!rawId || !BD_PHONE_REGEX.test(normPhone)) {
    return jsonResponse({ ok: false, error: 'Invalid Order ID or mobile number.' }, 400);
  }
  try {
    await ensureDatabaseSchema(env);
    const rows = await queryRows(
      getSql(env),
      `SELECT id, status, courier_partner, courier_tracking_id, created_at, total_bdt
       FROM chair_angan_orders
       WHERE UPPER(id) = $1 AND phone = $2
       LIMIT 1`,
      [rawId, normPhone]
    );
    if (!rows[0]) return jsonResponse({ ok: true, order: null });
    const r = rows[0];
    return jsonResponse({
      ok: true,
      order: {
        id: r.id,
        status: r.status,
        courier_partner: r.courier_partner || null,
        courier_tracking_id: r.courier_tracking_id || null,
        created_at: new Date(r.created_at as string).toISOString(),
        total_bdt: Number(r.total_bdt),
      },
    });
  } catch {
    return jsonResponse({ ok: false, error: 'Could not verify order status.' }, 500);
  }
}


/**
 * Real PDF invoice download (iPhone Safari + Messenger in-app browser safe).
 * Auth: session owner OR admin OR ?phone= matching the order phone.
 */
async function handleInvoicePdf(request: Request, env: Env, rawIdParam: string): Promise<Response> {
  if (!isDatabaseConfigured(env)) {
    return jsonResponse({ ok: false, error: 'DATABASE_URL is not configured.' }, 503);
  }
  const rawId = rawIdParam.trim().toUpperCase();
  const url = new URL(request.url);
  const normPhone = normalizeBdPhone(url.searchParams.get('phone') || '');
  const session = await getRequestSession(request, env);
  try {
    await ensureDatabaseSchema(env);
    const rows = await queryRows(
      getSql(env),
      `SELECT id, user_id, customer_email, customer_name, phone, division, district, upazila, address, note,
              items, subtotal_bdt, discount_bdt, delivery_fee_bdt, total_bdt, coupon_code, payment_method,
              status, risk_level, risk_reasons, courier_partner, courier_tracking_id, created_at, updated_at
       FROM chair_angan_orders
       WHERE UPPER(id) = $1
       LIMIT 1`,
      [rawId]
    );
    const r = rows[0];
    if (!r) return jsonResponse({ ok: false, error: 'Order not found.' }, 404);
    const isAdmin = session?.role === 'admin';
    const isOwner =
      !!session &&
      ((r.user_id && r.user_id === session.userId) ||
        (r.customer_email &&
          String(r.customer_email).toLowerCase() === session.email.trim().toLowerCase()));
    const phoneMatches =
      BD_PHONE_REGEX.test(normPhone) && normalizeBdPhone(String(r.phone)) === normPhone;
    if (!isAdmin && !isOwner && !phoneMatches) {
      return jsonResponse({ ok: false, error: 'Invoice access denied.' }, 403);
    }
    const order = mapOrderRow(r);
    const catalog = await loadPublicCatalog(env);
    const pdf = generateInvoicePdf(order, catalog.settings);
    const safeId = order.id.replace(/[^A-Za-z0-9_-]/g, '');
    return new Response(pdf as BodyInit, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="CHAIR-ANGAN-Invoice-${safeId}.pdf"`,
        'Cache-Control': 'no-store',
        'Content-Length': String(pdf.byteLength),
      },
    });
  } catch {
    return jsonResponse({ ok: false, error: 'Could not generate invoice.' }, 500);
  }
}

async function handleProfileUpdate(request: Request, env: Env): Promise<Response> {
  const session = await requireAuth(request, env);
  if (!isDatabaseConfigured(env)) {
    return jsonResponse({ ok: false, error: 'DATABASE_URL is not configured.' }, 503);
  }
  const body = await parseJsonBody(request);
  const parsed = ProfileUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      { ok: false, error: parsed.error.issues[0]?.message || 'Invalid profile.' },
      400
    );
  }
  try {
    await ensureDatabaseSchema(env);
    const d = parsed.data;
    const sql = getSql(env);
    const resolvedId = await ensureSessionUserRow(sql, session);
    if (resolvedId) {
      await queryRows(
        sql,
        `UPDATE chair_angan_users
         SET name = $1, phone = $2, default_division = $3, default_district = $4, default_upazila = $5, default_address = $6, updated_at = NOW()
         WHERE id = $7`,
        [d.name, d.phone, d.division, d.district, d.upazila, d.address, resolvedId]
      );
    }
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to update profile.' }, 500);
  }
}

async function handleContact(request: Request, env: Env): Promise<Response> {
  if (!isDatabaseConfigured(env)) {
    return jsonResponse({ ok: false, error: 'DATABASE_URL is not configured.' }, 503);
  }
  const body = await parseJsonBody(request);
  const parsed = ContactSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse(
      { ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' },
      400
    );
  }
  const session = await getRequestSession(request, env);
  try {
    await ensureDatabaseSchema(env);
    const id = `msg-${Date.now()}-${randomInt(100, 999)}`;
    const sql = getSql(env);
    const resolvedId =
      session && session.userId !== 'env-admin' ? await ensureSessionUserRow(sql, session) : null;
    await queryRows(
      sql,
      `INSERT INTO chair_angan_contact_messages (id, user_id, name, phone, email, message, is_read, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, false, NOW())`,
      [
        id,
        resolvedId,
        parsed.data.name,
        parsed.data.phone,
        parsed.data.email,
        parsed.data.message,
      ]
    );
    return jsonResponse({ ok: true }, 201);
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to submit message.' }, 500);
  }
}

async function handleAdminBootstrap(request: Request, env: Env): Promise<Response> {
  await requireAdmin(request, env);
  if (!isDatabaseConfigured(env)) {
    return jsonResponse({ ok: true, orders: [], blockedPhones: [], contactMessages: [] });
  }
  try {
    await ensureDatabaseSchema(env);
    const sql = getSql(env);
    const [ordersRes, blockedRes, msgRes] = await Promise.all([
      queryRows(sql, 'SELECT * FROM chair_angan_orders ORDER BY created_at DESC LIMIT 500'),
      queryRows(sql, 'SELECT * FROM chair_angan_blocked_phones ORDER BY created_at DESC'),
      queryRows(sql, 'SELECT * FROM chair_angan_contact_messages ORDER BY created_at DESC LIMIT 200'),
    ]);
    return jsonResponse({
      ok: true,
      orders: ordersRes.map(mapOrderRow),
      blockedPhones: blockedRes.map((b) => ({
        id: b.id,
        phone: b.phone,
        reason: b.reason,
        createdAt: new Date(b.created_at as string).toISOString(),
      })),
      contactMessages: msgRes.map((m) => ({
        id: m.id,
        name: m.name,
        phone: m.phone,
        email: m.email,
        message: m.message,
        isRead: m.is_read,
        createdAt: new Date(m.created_at as string).toISOString(),
      })),
    });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to load admin data.' }, 500);
  }
}

async function handleOrderStatus(
  request: Request,
  env: Env,
  orderId: string
): Promise<Response> {
  await requireAdmin(request, env);
  const body = await parseJsonBody(request);
  const parsed = OrderStatusSchema.safeParse(body);
  if (!parsed.success) return jsonResponse({ ok: false, error: 'Invalid status.' }, 400);
  try {
    await ensureDatabaseSchema(env);
    await queryRows(
      getSql(env),
      'UPDATE chair_angan_orders SET status = $1, updated_at = NOW() WHERE id = $2',
      [parsed.data.status, orderId]
    );
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to update order status.' }, 500);
  }
}

async function handleAdminOrderEdit(request: Request, env: Env, orderId: string): Promise<Response> {
  await requireAdmin(request, env);
  const parsed = AdminOrderEditSchema.safeParse(await parseJsonBody(request));
  if (!parsed.success) return jsonResponse({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid order edit.' }, 400);
  if (!isDatabaseConfigured(env)) return jsonResponse({ ok: false, error: 'DATABASE_URL is not configured.' }, 503);
  try {
    await ensureDatabaseSchema(env);
    const sql = getSql(env);
    const rows = await queryRows(sql, 'SELECT coupon_code FROM chair_angan_orders WHERE id = $1 LIMIT 1', [orderId]);
    if (rows.length === 0) return jsonResponse({ ok: false, error: 'Order not found.' }, 404);
    const catalog = await loadPublicCatalog(env);
    const totals = computeOrderTotals(parsed.data.items, catalog.products, (rows[0].coupon_code as string) || '', catalog.coupons);
    if (totals.items.length === 0) return jsonResponse({ ok: false, error: 'Selected products are unavailable.' }, 400);
    const d = parsed.data;
    const totalBdt = Math.max(0, totals.subtotalBdt - totals.discountBdt);
    await queryRows(sql,
      `UPDATE chair_angan_orders SET customer_name=$1, phone=$2, division=$3, district=$4, upazila=$5,
       address=$6, note=$7, status=$8, items=$9::jsonb, subtotal_bdt=$10, discount_bdt=$11,
       delivery_fee_bdt=0, total_bdt=$12, updated_at=NOW() WHERE id=$13`,
      [d.customerName, d.phone, d.division, d.district, d.upazila, d.address, d.note, d.status,
       JSON.stringify(totals.items), totals.subtotalBdt, totals.discountBdt, totalBdt, orderId]);
    return jsonResponse({ ok: true, items: totals.items, subtotalBdt: totals.subtotalBdt, discountBdt: totals.discountBdt, totalBdt });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to update order.' }, 500);
  }
}

async function handleAdminOrdersBulkDelete(request: Request, env: Env): Promise<Response> {
  await requireAdmin(request, env);
  const body = (await parseJsonBody(request)) as { ids?: unknown } | null;
  const ids = Array.isArray(body?.ids) ? [...new Set(body.ids.filter((x): x is string => typeof x === 'string' && x.length > 0))] : [];
  if (ids.length === 0 || ids.length > 100) return jsonResponse({ ok: false, error: 'ids must be 1-100 order ids.' }, 400);
  if (!isDatabaseConfigured(env)) return jsonResponse({ ok: false, error: 'DATABASE_URL is not configured.' }, 503);
  try {
    await ensureDatabaseSchema(env);
    const rows = await queryRows(getSql(env), 'DELETE FROM chair_angan_orders WHERE id = ANY($1::text[]) RETURNING id', [ids]);
    return jsonResponse({ ok: true, deleted: rows.length });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to delete orders.' }, 500);
  }
}

async function handleAdminMessageDelete(request: Request, env: Env, id: string): Promise<Response> {
  await requireAdmin(request, env);
  if (!isDatabaseConfigured(env)) return jsonResponse({ ok: false, error: 'DATABASE_URL is not configured.' }, 503);
  try {
    await ensureDatabaseSchema(env);
    await queryRows(getSql(env), 'DELETE FROM chair_angan_contact_messages WHERE id = $1', [id]);
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to delete message.' }, 500);
  }
}

async function handleAdminOrderDelete(request: Request, env: Env, orderId: string): Promise<Response> {
  await requireAdmin(request, env);
  if (!isDatabaseConfigured(env)) return jsonResponse({ ok: false, error: 'DATABASE_URL is not configured.' }, 503);
  try {
    await ensureDatabaseSchema(env);
    const rows = await queryRows(getSql(env), 'DELETE FROM chair_angan_orders WHERE id = $1 RETURNING id', [orderId]);
    if (rows.length === 0) return jsonResponse({ ok: false, error: 'Order not found.' }, 404);
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to delete order.' }, 500);
  }
}

async function bookWithBangladeshCourier(
  env: Env,
  order: Record<string, unknown>,
  partner: CourierPartner
): Promise<{ ok: boolean; trackingId?: string; error?: string }> {
  const orderId = order.id as string;
  if (partner === 'Own Delivery') {
    return { ok: true, trackingId: `OWN-${orderId.slice(-6)}` };
  }

  if (partner === 'Steadfast') {
    const apiKey = (env.STEADFAST_API_KEY || '').trim();
    const secretKey = (env.STEADFAST_SECRET_KEY || '').trim();
    if (!apiKey || !secretKey) {
      return { ok: false, error: 'STEADFAST_API_KEY / STEADFAST_SECRET_KEY not set in server env' };
    }
    const r = await fetch('https://portal.packzy.com/api/v1/create_order', {
      method: 'POST',
      headers: { 'Api-Key': apiKey, 'Secret-Key': secretKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        invoice: orderId,
        recipient_name: order.customer_name,
        recipient_phone: order.phone,
        recipient_address: `${order.address}, ${order.upazila}, ${order.district}`,
        cod_amount: order.total_bdt,
        note: order.note || '',
      }),
    });
    const data = (await r.json()) as {
      consignment?: { tracking_code?: string; consignment_id?: string | number };
      message?: string;
    };
    const code = data.consignment?.tracking_code || String(data.consignment?.consignment_id || '');
    if (r.ok && code) return { ok: true, trackingId: code };
    return { ok: false, error: data.message || 'Steadfast API booking rejected.' };
  }

  if (partner === 'RedX') {
    const token = (env.REDX_API_TOKEN || '').trim();
    if (!token) return { ok: false, error: 'REDX_API_TOKEN not set in server env' };
    const r = await fetch('https://openapi.redx.com.bd/v1.0.0-beta/parcel', {
      method: 'POST',
      headers: { 'API-ACCESS-TOKEN': `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: order.customer_name,
        customer_phone: order.phone,
        delivery_area: order.upazila,
        customer_address: `${order.address}, ${order.upazila}, ${order.district}`,
        merchant_invoice_id: orderId,
        cash_collection_amount: order.total_bdt,
        parcel_weight: 5000,
        instruction: order.note || '',
      }),
    });
    const data = (await r.json()) as { tracking_id?: string; message?: string };
    if (r.ok && data.tracking_id) return { ok: true, trackingId: data.tracking_id };
    return { ok: false, error: data.message || 'RedX API booking rejected.' };
  }

  if (partner === 'Pathao') {
    const clientId = (env.PATHAO_CLIENT_ID || '').trim();
    const clientSecret = (env.PATHAO_CLIENT_SECRET || '').trim();
    const username = (env.PATHAO_USERNAME || '').trim();
    const password = (env.PATHAO_PASSWORD || '').trim();
    const storeId = Number((env.PATHAO_STORE_ID || '0').trim());
    if (!clientId || !clientSecret || !username || !password || !storeId) {
      return { ok: false, error: 'Pathao API credentials / PATHAO_STORE_ID not set in server env' };
    }
    const tokenRes = await fetch('https://api-hermes.pathao.com/aladdin/api/v1/issue-token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        username,
        password,
        grant_type: 'password',
      }),
    });
    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenRes.ok || !tokenJson.access_token) {
      return { ok: false, error: 'Pathao token authentication failed.' };
    }
    const orderRes = await fetch('https://api-hermes.pathao.com/aladdin/api/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        store_id: storeId,
        merchant_order_id: orderId,
        recipient_name: order.customer_name,
        recipient_phone: order.phone,
        recipient_address: `${order.address}, ${order.upazila}, ${order.district}`,
        delivery_type: 48,
        item_type: 2,
        special_instruction: order.note || '',
        item_quantity: 1,
        item_weight: 5,
        amount_to_collect: order.total_bdt,
      }),
    });
    const orderJson = (await orderRes.json()) as {
      data?: { consignment_id?: string };
      message?: string;
    };
    if (orderRes.ok && orderJson.data?.consignment_id) {
      return { ok: true, trackingId: orderJson.data.consignment_id };
    }
    return { ok: false, error: orderJson.message || 'Pathao order creation failed.' };
  }

  return { ok: false, error: 'Unsupported courier partner.' };
}

async function handleBookCourier(
  request: Request,
  env: Env,
  orderId: string
): Promise<Response> {
  await requireAdmin(request, env);
  const body = await parseJsonBody(request);
  const parsed = BookCourierSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ ok: false, error: 'Invalid courier booking payload.' }, 400);
  }
  try {
    await ensureDatabaseSchema(env);
    const sql = getSql(env);
    const rows = await queryRows(sql, 'SELECT * FROM chair_angan_orders WHERE id = $1 LIMIT 1', [
      orderId,
    ]);
    if (!rows[0]) return jsonResponse({ ok: false, error: 'Order not found.' }, 404);

    let trackingId = parsed.data.manualTrackingId || '';
    if (!trackingId) {
      const booked = await bookWithBangladeshCourier(env, rows[0], parsed.data.partner);
      if (!booked.ok || !booked.trackingId) {
        return jsonResponse({ ok: false, error: booked.error || 'Courier booking failed.' }, 400);
      }
      trackingId = booked.trackingId;
    }

    await queryRows(
      sql,
      `UPDATE chair_angan_orders
       SET courier_partner = $1,
           courier_tracking_id = $2,
           status = CASE WHEN status IN ('Pending', 'Confirmed') THEN 'Shipped' ELSE status END,
           updated_at = NOW()
       WHERE id = $3`,
      [parsed.data.partner, trackingId, orderId]
    );
    return jsonResponse({ ok: true, trackingId });
  } catch {
    return jsonResponse({ ok: false, error: 'Courier booking request failed.' }, 500);
  }
}

async function handleBlockPhone(request: Request, env: Env): Promise<Response> {
  await requireAdmin(request, env);
  const body = await parseJsonBody(request);
  const parsed = BlockPhoneSchema.safeParse(body);
  if (!parsed.success) return jsonResponse({ ok: false, error: 'Invalid phone number.' }, 400);
  try {
    await ensureDatabaseSchema(env);
    const id = `blk-${Date.now()}`;
    await queryRows(
      getSql(env),
      `INSERT INTO chair_angan_blocked_phones (id, phone, reason, created_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (phone) DO UPDATE SET reason = EXCLUDED.reason`,
      [id, parsed.data.phone, parsed.data.reason]
    );
    return jsonResponse({ ok: true, id }, 201);
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to block phone number.' }, 500);
  }
}

async function handleUnblockPhone(request: Request, env: Env, id: string): Promise<Response> {
  await requireAdmin(request, env);
  try {
    await ensureDatabaseSchema(env);
    await queryRows(getSql(env), 'DELETE FROM chair_angan_blocked_phones WHERE id = $1', [id]);
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to unblock phone number.' }, 500);
  }
}

async function handleMessageRead(request: Request, env: Env, id: string): Promise<Response> {
  await requireAdmin(request, env);
  try {
    await ensureDatabaseSchema(env);
    await queryRows(
      getSql(env),
      'UPDATE chair_angan_contact_messages SET is_read = true WHERE id = $1',
      [id]
    );
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ ok: false, error: 'Failed to update message.' }, 500);
  }
}

// Purchase events are sent ONLY server-side after a real order is created
// (sendServerPurchaseEvent). The public endpoint accepts just non-Purchase
// funnel events, so nobody can forge Purchase conversions.
async function sendCapiEvent(
  env: Env,
  event: { eventName: string; eventId: string; pageUrl: string; valueBdt: number; userAgent: string }
): Promise<void> {
  const pixelId = (env.META_PIXEL_ID || '').trim();
  const accessToken = (env.META_CAPI_ACCESS_TOKEN || '').trim();
  if (!pixelId || !accessToken) return;
  const endpoint = `https://graph.facebook.com/v20.0/${encodeURIComponent(pixelId)}/events`;
  await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      data: [
        {
          event_name: event.eventName,
          event_time: Math.floor(Date.now() / 1000),
          event_id: event.eventId,
          action_source: 'website',
          event_source_url: event.pageUrl,
          user_data: { client_user_agent: event.userAgent },
          custom_data: { currency: 'BDT', value: event.valueBdt },
        },
      ],
      access_token: accessToken,
    }),
  });
}

function sendServerPurchaseEvent(
  request: Request,
  env: Env,
  orderId: string,
  totalBdt: number
): void {
  const origin = (env.APP_URL || '').trim().replace(/\/$/, '') || new URL(request.url).origin;
  void sendCapiEvent(env, {
    eventName: 'Purchase',
    eventId: `purchase-${orderId}`,
    pageUrl: `${origin}/order-success/${orderId}`,
    valueBdt: totalBdt,
    userAgent: request.headers.get('user-agent') || '',
  }).catch(() => undefined);
}

async function handleCapi(request: Request, env: Env): Promise<Response> {
  const pixelId = (env.META_PIXEL_ID || '').trim();
  const accessToken = (env.META_CAPI_ACCESS_TOKEN || '').trim();
  if (!pixelId || !accessToken) return jsonResponse({ ok: true, skipped: true });

  const body = await parseJsonBody(request);
  const schema = z.object({
    // Allowlist: Purchase is deliberately excluded (server-side only).
    eventName: z.enum(['PageView', 'ViewContent', 'AddToCart', 'InitiateCheckout', 'Search', 'Lead']),
    eventId: z.string().min(6).max(80),
    pageUrl: z.string().url().max(500),
    valueBdt: z.number().nonnegative().max(10_000_000).optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return jsonResponse({ ok: false, error: 'Invalid event payload.' }, 400);

  try {
    await sendCapiEvent(env, {
      eventName: parsed.data.eventName,
      eventId: parsed.data.eventId,
      pageUrl: parsed.data.pageUrl,
      valueBdt: parsed.data.valueBdt || 0,
      userAgent: request.headers.get('user-agent') || '',
    });
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ ok: false });
  }
}

// ---------------------------------------------------------------------------
// Router
// ---------------------------------------------------------------------------
async function dispatchApiRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  try {
    if (!rateLimitOk(request, 'general', 60_000, 120)) {
      return jsonResponse({ ok: false, error: 'Too many requests. Please slow down.' }, 429);
    }
    if (!verifySameOrigin(request, env)) {
      return jsonResponse(
        { ok: false, error: 'Forbidden: Cross-origin state mutation blocked.' },
        403
      );
    }

    const authLimited = () =>
      rateLimitOk(request, 'auth', 15 * 60_000, 12)
        ? null
        : jsonResponse(
            { ok: false, error: 'Too many authentication attempts. Try again in 15 minutes.' },
            429
          );

    if (method === 'GET' && path === '/api/health') return await handleHealth(env);
    if (method === 'GET' && path === '/api/auth/me') return await handleAuthMe(request, env);
    if (method === 'POST' && path === '/api/auth/logout') {
      return jsonResponse({ ok: true }, 200, {}, [clearSessionCookie(), clearUiHintCookie()]);
    }
    if (method === 'GET' && path === '/api/auth/google') {
      return authLimited() || await handleGoogleStart(request, env);
    }
    if (method === 'GET' && path === '/api/auth/google/callback') {
      return authLimited() || await handleGoogleCallback(request, env);
    }
    if (method === 'POST' && path === '/api/auth/admin/login') {
      return authLimited() || await handleAdminLogin(request, env);
    }
    if (method === 'GET' && path === '/api/cms/public') return await handleCmsPublic(env);
    if (method === 'PUT' && path === '/api/admin/cms') return await handleAdminCmsPut(request, env);
    if (method === 'POST' && path === '/api/orders') {
      if (!rateLimitOk(request, 'order', 10 * 60_000, 8)) {
        return jsonResponse(
          { ok: false, error: 'Too many order submissions. Please wait a few minutes.' },
          429
        );
      }
      return await handleCreateOrder(request, env);
    }
    if (method === 'GET' && path === '/api/orders/my') return await handleMyOrders(request, env);
    if (method === 'GET' && path === '/api/orders/track') {
      if (!rateLimitOk(request, 'track', 5 * 60_000, 20)) {
        return jsonResponse({ ok: false, error: 'Too many tracking requests.' }, 429);
      }
      return await handleTrackOrderPublic(request, env);
    }
    if (method === 'PUT' && path === '/api/account/profile') {
      return await handleProfileUpdate(request, env);
    }
    if (method === 'POST' && path === '/api/contact') {
      if (!rateLimitOk(request, 'contact', 10 * 60_000, 5)) {
        return jsonResponse(
          { ok: false, error: 'Too many messages sent. Please try again shortly.' },
          429
        );
      }
      return await handleContact(request, env);
    }
    if (method === 'GET' && path === '/api/admin/bootstrap') {
      return await handleAdminBootstrap(request, env);
    }
    if (method === 'POST' && path === '/api/admin/blocked-phones') {
      return await handleBlockPhone(request, env);
    }
    if (method === 'POST' && path === '/api/events/capi') {
      if (!rateLimitOk(request, 'capi', 60_000, 30)) {
        return jsonResponse({ ok: false, error: 'Too many events. Please slow down.' }, 429);
      }
      return await handleCapi(request, env);
    }

    const invoiceMatch = path.match(/^\/api\/orders\/([^/]+)\/invoice\.pdf$/);
    if (method === 'GET' && invoiceMatch) {
      if (!rateLimitOk(request, 'track', 5 * 60_000, 20)) {
        return jsonResponse({ ok: false, error: 'Too many tracking requests.' }, 429);
      }
      return await handleInvoicePdf(request, env, decodeURIComponent(invoiceMatch[1]));
    }
    if (method === 'POST' && path === '/api/admin/orders/bulk-delete') {
      return await handleAdminOrdersBulkDelete(request, env);
    }
    const adminMessageMatch = path.match(/^\/api\/admin\/messages\/([^/]+)$/);
    if (method === 'DELETE' && adminMessageMatch) {
      return await handleAdminMessageDelete(request, env, decodeURIComponent(adminMessageMatch[1]));
    }
    const adminOrderMatch = path.match(/^\/api\/admin\/orders\/([^/]+)$/);
    if (method === 'PATCH' && adminOrderMatch) {
      return await handleAdminOrderEdit(request, env, decodeURIComponent(adminOrderMatch[1]));
    }
    if (method === 'DELETE' && adminOrderMatch) {
      return await handleAdminOrderDelete(request, env, decodeURIComponent(adminOrderMatch[1]));
    }
    const orderStatusMatch = path.match(/^\/api\/admin\/orders\/([^/]+)\/status$/);
    if (method === 'PATCH' && orderStatusMatch) {
      return await handleOrderStatus(request, env, decodeURIComponent(orderStatusMatch[1]));
    }
    const bookCourierMatch = path.match(/^\/api\/admin\/orders\/([^/]+)\/book-courier$/);
    if (method === 'POST' && bookCourierMatch) {
      return await handleBookCourier(request, env, decodeURIComponent(bookCourierMatch[1]));
    }
    const blockedMatch = path.match(/^\/api\/admin\/blocked-phones\/([^/]+)$/);
    if (method === 'DELETE' && blockedMatch) {
      return await handleUnblockPhone(request, env, decodeURIComponent(blockedMatch[1]));
    }
    const messageMatch = path.match(/^\/api\/admin\/messages\/([^/]+)\/read$/);
    if (method === 'PATCH' && messageMatch) {
      return await handleMessageRead(request, env, decodeURIComponent(messageMatch[1]));
    }

    return jsonResponse({ ok: false, error: 'Not found.' }, 404);
  } catch (err) {
    if (err instanceof HttpError) {
      return jsonResponse({ ok: false, error: err.message }, err.status);
    }
    return jsonResponse({ ok: false, error: 'An unexpected server error occurred.' }, 500);
  }
}

export async function handleApiRequest(request: Request, env: Env): Promise<Response> {
  const response = await dispatchApiRequest(request, env);
  const refresh = pendingRefreshCookies.get(request);
  if (!refresh || refresh.length === 0) return response;
  pendingRefreshCookies.delete(request);
  const headers = new Headers(response.headers);
  for (const cookie of refresh) headers.append('Set-Cookie', cookie);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export const onRequest = async (context: PagesContext): Promise<Response> =>
  handleApiRequest(context.request, context.env);
