import 'dotenv/config';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { z } from 'zod';
import { INITIAL_CMS_STATE } from '../src/data/seedData';
import type { CmsState, CourierPartner, Order } from '../src/types/cms';
import { computeOrderTotals } from '../src/utils/commerce';
import { sanitizeRichHtml, sanitizeSafeImageSrc } from '../src/utils/security';
import { generateInvoicePdf } from '../shared/invoicePdf';
import { injectCanonical } from '../shared/canonical';
import { injectVerificationTags, type VerificationTags } from '../shared/verificationTags';
import { ensureDatabaseSchema, getDbPool, isDatabaseConfigured } from './db';
import {
  clearSessionCookie,
  consumeOAuthStateCookie,
  createOAuthStateCookie,
  createRateLimiter,
  getRequestSession,
  sanitizeRelativeRedirect,
  securityHeadersMiddleware,
  setSessionCookie,
  setUiHintCookie,
  refreshAdminActivityCookie,
  verifyAdminCredentials,
  verifySameOriginMiddleware,
  type SessionPayload,
} from './security';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// Canonical host: www.chairangan.com -> chairangan.com (SEO duplicate avoidance).
// Exact host match only, so pages.dev / localhost / preview hosts are unaffected.
app.use((req: Request, res: Response, next: NextFunction) => {
  if (process.env.NODE_ENV === 'production') {
    const host = String(req.headers.host || '').toLowerCase().split(':')[0];
    if (host === 'www.chairangan.com') {
      const status = req.method === 'GET' || req.method === 'HEAD' ? 301 : 308;
      res.redirect(status, `https://chairangan.com${req.originalUrl}`);
      return;
    }
  }
  next();
});

app.use(securityHeadersMiddleware);
app.use(express.json({ limit: '6mb' }));

// Global & Route-Specific Rate Limiters
const generalApiLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 120,
  message: 'Too many requests. Please slow down.',
});
const authLimiter = createRateLimiter({
  windowMs: 15 * 60_000,
  max: 12,
  message: 'Too many authentication attempts. Try again in 15 minutes.',
});
const orderLimiter = createRateLimiter({
  windowMs: 10 * 60_000,
  max: 8,
  message: 'Too many order submissions. Please wait a few minutes.',
});
const capiLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 30,
  message: 'Too many events. Please slow down.',
});
const contactLimiter = createRateLimiter({
  windowMs: 10 * 60_000,
  max: 5,
  message: 'Too many messages sent. Please try again shortly.',
});

app.use('/api', generalApiLimiter);
app.use('/api', verifySameOriginMiddleware);

// Zod Schemas (Strict Server-Side Validation)
const BD_PHONE_REGEX = /^01[3-9]\d{8}$/;

function normalizeBdPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('8801') && digits.length === 13) {
    return digits.slice(2);
  }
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

function requireAuth(req: Request, res: Response): SessionPayload | null {
  const session = getRequestSession(req);
  if (!session) {
    res.status(401).json({ ok: false, error: 'অনুগ্রহ করে প্রথমে Google দিয়ে সাইন ইন করুন।' });
    return null;
  }
  return session;
}

function requireAdmin(req: Request, res: Response): SessionPayload | null {
  const session = getRequestSession(req);
  if (!session || session.role !== 'admin') {
    res.status(403).json({ ok: false, error: 'Forbidden: Administrator access required.' });
    return null;
  }
  refreshAdminActivityCookie(res, session); // sliding 30-min idle window
  return session;
}

async function loadPublicCatalogFromDb(): Promise<Omit<
  CmsState,
  'orders' | 'blockedPhones' | 'contactMessages' | 'analyticsEvents'
>> {
  if (!isDatabaseConfigured()) {
    const { orders: _o, blockedPhones: _b, contactMessages: _c, analyticsEvents: _a, ...pub } =
      INITIAL_CMS_STATE;
    void _o;
    void _b;
    void _c;
    void _a;
    return pub;
  }
  await ensureDatabaseSchema();
  const { rows } = await getDbPool().query<{ payload: Partial<CmsState> }>(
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

function getAppOrigin(req: Request): string {
  const configured = (process.env.APP_URL || '').trim().replace(/\/$/, '');
  if (configured) return configured;
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host || 'localhost:3000';
  return `${proto}://${host}`;
}

// =========================================================================
// 1. HEALTH & SESSION ENDPOINTS
// =========================================================================
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    backend: true,
    dbConfigured: isDatabaseConfigured(),
    googleOAuthConfigured: Boolean(
      (process.env.GOOGLE_CLIENT_ID || '').trim() &&
        (process.env.GOOGLE_CLIENT_SECRET || '').trim()
    ),
  });
});

app.get('/api/auth/me', async (req, res) => {
  const session = getRequestSession(req);
  if (session) refreshAdminActivityCookie(res, session);
  if (!session) {
    res.json({ ok: true, user: null });
    return;
  }

  if (isDatabaseConfigured() && session.userId !== 'env-admin') {
    try {
      await ensureDatabaseSchema();
      const { rows } = await getDbPool().query(
        `SELECT id, email, name, avatar_url, phone, default_division, default_district, default_upazila, default_address, role, email_verified
         FROM chair_angan_users WHERE id = $1 LIMIT 1`,
        [session.userId]
      );
      if (rows[0]) {
        const u = rows[0];
        res.json({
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
        return;
      }
    } catch {
      // Fall back to verified session claims
    }
  }

  res.json({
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
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

// =========================================================================
// 2. GOOGLE OAUTH 2.0 (Nonce State Cookie + Open Redirect Guard + Verified Email)
// =========================================================================
app.get('/api/auth/google', authLimiter, (req, res) => {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) {
    res.status(503).json({ ok: false, error: 'Google OAuth is not configured on this server.' });
    return;
  }

  const returnTo = sanitizeRelativeRedirect(req.query.returnTo as string | undefined);
  const stateNonce = createOAuthStateCookie(res, returnTo);
  const redirectUri = `${getAppOrigin(req)}/api/auth/google/callback`;

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', stateNonce);
  authUrl.searchParams.set('prompt', 'select_account');

  res.redirect(302, authUrl.toString());
});

app.get('/api/auth/google/callback', authLimiter, async (req, res) => {
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  const queryState = typeof req.query.state === 'string' ? req.query.state : '';

  const stateCheck = consumeOAuthStateCookie(req, res, queryState);
  if (!stateCheck.ok || !code) {
    res.redirect(302, '/?auth_error=invalid_oauth_state');
    return;
  }

  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const redirectUri = `${getAppOrigin(req)}/api/auth/google/callback`;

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
      res.redirect(302, '/?auth_error=oauth_token_exchange_failed');
      return;
    }
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      res.redirect(302, '/?auth_error=missing_access_token');
      return;
    }

    const profileRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!profileRes.ok) {
      res.redirect(302, '/?auth_error=userinfo_failed');
      return;
    }
    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!profile.sub || !profile.email || profile.email_verified !== true) {
      res.redirect(302, '/?auth_error=unverified_google_email');
      return;
    }

    const normalizedEmail = profile.email.trim().toLowerCase();
    const configuredAdminEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    // Privilege Escalation Guard: only exact server ADMIN_EMAIL receives admin role
    const assignedRole: 'customer' | 'admin' =
      configuredAdminEmail && normalizedEmail === configuredAdminEmail ? 'admin' : 'customer';

    let userId: string = crypto.randomUUID();
    const displayName = (profile.name || normalizedEmail.split('@')[0]).slice(0, 120);
    const avatarUrl =
      profile.picture && profile.picture.startsWith('https://') ? profile.picture : undefined;

    if (isDatabaseConfigured()) {
      await ensureDatabaseSchema();
      const { rows } = await getDbPool().query<{ id: string; role: 'customer' | 'admin' }>(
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
      if (rows[0]) {
        userId = rows[0].id;
      }
    }

    setSessionCookie(res, {
      userId,
      email: normalizedEmail,
      name: displayName,
      avatarUrl,
      role: assignedRole,
    });
    setUiHintCookie(res, { name: displayName, email: normalizedEmail, avatarUrl, role: assignedRole });

    res.redirect(302, stateCheck.returnTo);
  } catch {
    res.redirect(302, '/?auth_error=oauth_unexpected_error');
  }
});

// =========================================================================
// 3. ADMIN PASSWORD LOGIN (scrypt + timingSafeEqual + HttpOnly Session)
// =========================================================================
app.post('/api/auth/admin/login', authLimiter, (req, res) => {
  const parsed = AdminLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid email or password format.' });
    return;
  }

  const ok = verifyAdminCredentials(parsed.data.email, parsed.data.password);
  if (!ok) {
    res.status(401).json({ ok: false, error: 'Invalid administrator credentials.' });
    return;
  }

  const normalizedEmail = parsed.data.email.trim().toLowerCase();
  setSessionCookie(res, {
    userId: 'env-admin',
    email: normalizedEmail,
    name: 'Administrator',
    role: 'admin',
  });
  setUiHintCookie(res, { name: 'Administrator', email: normalizedEmail, role: 'admin' });
  res.json({
    ok: true,
    user: {
      id: 'env-admin',
      email: normalizedEmail,
      name: 'Administrator',
      role: 'admin',
    },
  });
});

// =========================================================================
// 4. PUBLIC & ADMIN CMS ENDPOINTS (XSS Sanitized + SVG Blocked)
// =========================================================================
app.get('/api/cms/public', async (_req, res) => {
  try {
    const publicCatalog = await loadPublicCatalogFromDb();
    res.json({ ok: true, catalog: publicCatalog });
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to load catalog.' });
  }
});

app.put('/api/admin/cms', async (req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  if (!isDatabaseConfigured()) {
    res.status(503).json({ ok: false, error: 'DATABASE_URL is not configured.' });
    return;
  }

  try {
    const raw = (req.body?.catalog || {}) as Partial<CmsState>;

    // Block SVG URLs and sanitize rich HTML server-side before saving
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

    await ensureDatabaseSchema();
    await getDbPool().query(
      `INSERT INTO chair_angan_cms_documents (key, payload, updated_at)
       VALUES ($1, $2::jsonb, NOW())
       ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
      ['public_catalog', JSON.stringify(safePayload)]
    );

    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to persist CMS state.' });
  }
});

// =========================================================================
// 5. ORDERS, PROFILE & ZERO-PRICE-TAMPERING CHECKOUT (Guest allowed, Google optional)
// =========================================================================
app.post('/api/orders', orderLimiter, async (req, res) => {
  const session = getRequestSession(req); // null = guest checkout
  if (!isDatabaseConfigured()) {
    res.status(503).json({ ok: false, error: 'DATABASE_URL is not configured.' });
    return;
  }

  const parsed = OrderSubmissionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid order details.',
    });
    return;
  }

  const data = parsed.data;
  if (data.honeypot && data.honeypot.trim().length > 0) {
    res.status(400).json({ ok: false, error: 'Automated submission rejected.' });
    return;
  }

  try {
    await ensureDatabaseSchema();
    const db = getDbPool();

    // Check blocked phone numbers strictly on the server
    const blockedCheck = await db.query(
      'SELECT reason FROM chair_angan_blocked_phones WHERE phone = $1 LIMIT 1',
      [data.phone]
    );
    if (blockedCheck.rows.length > 0) {
      res.status(403).json({
        ok: false,
        error: 'এই নম্বর থেকে অর্ডার গ্রহণ সাময়িকভাবে বন্ধ রয়েছে। অনুগ্রহ করে হটলাইনে যোগাযোগ করুন।',
      });
      return;
    }

    // Load authoritative product catalog & coupons from Neon DB (Zero Price Tampering!)
    const catalog = await loadPublicCatalogFromDb();
    const totals = computeOrderTotals(
      data.items,
      catalog.products,
      data.couponCode,
      catalog.coupons
    );

    if (totals.items.length === 0) {
      res.status(400).json({ ok: false, error: 'Selected products are unavailable.' });
      return;
    }

    // Delivery fee is strictly 0 BDT across all 64 districts
    const deliveryFeeBdt = 0;
    const authoritativeTotalBdt = Math.max(0, totals.subtotalBdt - totals.discountBdt + deliveryFeeBdt);
    const orderId = `CA-${Date.now().toString().slice(-6)}-${crypto.randomInt(10, 99)}`;
    const nowIso = new Date().toISOString();

    await db.query(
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
        session && session.userId !== 'env-admin' ? session.userId : null,
        session?.email || '',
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

    // Increment coupon usage count on server when redeemed
    if (totals.appliedCoupon) {
      const updatedCoupons = catalog.coupons.map((c) =>
        c.id === totals.appliedCoupon!.id ? { ...c, usedCount: c.usedCount + 1 } : c
      );
      await db.query(
        `INSERT INTO chair_angan_cms_documents (key, payload, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (key) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
        ['public_catalog', JSON.stringify({ ...catalog, coupons: updatedCoupons })]
      );
    }

    // Save customer's default shipping details for convenience on next order (signed-in only)
    if (session && session.userId !== 'env-admin') await db.query(
      `UPDATE chair_angan_users
       SET phone = $1, default_division = $2, default_district = $3, default_upazila = $4, default_address = $5, updated_at = NOW()
       WHERE id = $6`,
      [data.phone, data.division, data.district, data.upazila, data.address, session.userId]
    );

    const createdOrder: Order = {
      id: orderId,
      customerUserId: session && session.userId !== 'env-admin' ? session.userId : undefined,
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

    sendServerPurchaseEvent(req, orderId, authoritativeTotalBdt);
    res.status(201).json({ ok: true, order: createdOrder });
  } catch (err: unknown) {
    const pgCode = (err as { code?: string })?.code;
    if (pgCode === '23505') {
      res.status(409).json({ ok: false, error: 'Duplicate transaction reference detected.' });
      return;
    }
    res.status(500).json({ ok: false, error: 'Could not place order. Please try again.' });
  }
});

// IDOR-Proof Customer Orders Endpoint: derives userId strictly from verified session cookie
app.get('/api/orders/my', async (req, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  if (!isDatabaseConfigured()) {
    res.json({ ok: true, orders: [] });
    return;
  }

  try {
    await ensureDatabaseSchema();
    const { rows } = await getDbPool().query(
      `SELECT id, user_id, customer_email, customer_name, phone, division, district, upazila, address, note,
              items, subtotal_bdt, discount_bdt, delivery_fee_bdt, total_bdt, coupon_code, payment_method,
              status, risk_level, risk_reasons, courier_partner, courier_tracking_id, created_at, updated_at
       FROM chair_angan_orders
       WHERE user_id = $1 OR LOWER(customer_email) = LOWER($2)
       ORDER BY created_at DESC LIMIT 100`,
      [session.userId, session.email]
    );
    const orders: Order[] = rows.map((r) => ({
      id: r.id,
      customerUserId: r.user_id,
      customerEmail: r.customer_email,
      customerName: r.customer_name,
      phone: r.phone,
      division: r.division,
      district: r.district,
      upazila: r.upazila,
      address: r.address,
      note: r.note,
      items: r.items,
      subtotalBdt: r.subtotal_bdt,
      discountBdt: r.discount_bdt,
      deliveryFeeBdt: r.delivery_fee_bdt,
      totalBdt: r.total_bdt,
      couponCode: r.coupon_code || undefined,
      paymentMethod: 'COD',
      status: r.status,
      riskLevel: r.risk_level,
      riskReasons: r.risk_reasons || [],
      courierPartner: r.courier_partner || undefined,
      courierTrackingId: r.courier_tracking_id || undefined,
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString(),
    }));
    res.json({ ok: true, orders });
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to load orders.' });
  }
});


const trackLimiter = createRateLimiter({
  windowMs: 10 * 60_000,
  max: 30,
  message: 'Too many tracking requests. Please wait a few minutes.',
});

app.get('/api/orders/track', trackLimiter, async (req, res) => {
  if (!isDatabaseConfigured()) {
    res.json({ ok: true, order: null });
    return;
  }
  const rawId = String(req.query.id || '').trim().toUpperCase();
  const normPhone = normalizeBdPhone(String(req.query.phone || ''));
  if (!rawId || !BD_PHONE_REGEX.test(normPhone)) {
    res.status(400).json({ ok: false, error: 'Invalid Order ID or mobile number.' });
    return;
  }
  try {
    await ensureDatabaseSchema();
    const { rows } = await getDbPool().query(
      `SELECT id, status, courier_partner, courier_tracking_id, created_at, total_bdt
       FROM chair_angan_orders
       WHERE UPPER(id) = $1 AND phone = $2
       LIMIT 1`,
      [rawId, normPhone]
    );
    if (!rows[0]) {
      res.json({ ok: true, order: null });
      return;
    }
    const r = rows[0];
    res.json({
      ok: true,
      order: {
        id: r.id,
        status: r.status,
        courier_partner: r.courier_partner || null,
        courier_tracking_id: r.courier_tracking_id || null,
        created_at: new Date(r.created_at).toISOString(),
        total_bdt: Number(r.total_bdt),
      },
    });
  } catch {
    res.status(500).json({ ok: false, error: 'Could not verify order status.' });
  }
});

/**
 * Real PDF invoice download. Works in iPhone Safari and Messenger/Facebook
 * in-app browsers where blob: HTML downloads are blocked.
 * Auth: session owner OR admin OR ?phone= matching the order phone.
 */
app.get('/api/orders/:id/invoice.pdf', trackLimiter, async (req, res) => {
  if (!isDatabaseConfigured()) {
    res.status(503).json({ ok: false, error: 'DATABASE_URL is not configured.' });
    return;
  }
  const rawId = String(req.params.id || '').trim().toUpperCase();
  const normPhone = normalizeBdPhone(String(req.query.phone || ''));
  const session = getRequestSession(req);
  try {
    await ensureDatabaseSchema();
    const { rows } = await getDbPool().query(
      `SELECT id, user_id, customer_email, customer_name, phone, division, district, upazila, address, note,
              items, subtotal_bdt, discount_bdt, delivery_fee_bdt, total_bdt, coupon_code, payment_method,
              status, risk_level, risk_reasons, courier_partner, courier_tracking_id, created_at, updated_at
       FROM chair_angan_orders
       WHERE UPPER(id) = $1
       LIMIT 1`,
      [rawId]
    );
    const r = rows[0];
    if (!r) {
      res.status(404).json({ ok: false, error: 'Order not found.' });
      return;
    }
    const isAdmin = session?.role === 'admin';
    const isOwner =
      !!session &&
      ((r.user_id && r.user_id === session.userId) ||
        (r.customer_email &&
          String(r.customer_email).toLowerCase() === session.email.trim().toLowerCase()));
    const phoneMatches = BD_PHONE_REGEX.test(normPhone) && normalizeBdPhone(String(r.phone)) === normPhone;
    if (!isAdmin && !isOwner && !phoneMatches) {
      res.status(403).json({ ok: false, error: 'Invoice access denied.' });
      return;
    }
    const order: Order = {
      id: r.id,
      customerUserId: r.user_id,
      customerEmail: r.customer_email,
      customerName: r.customer_name,
      phone: r.phone,
      division: r.division,
      district: r.district,
      upazila: r.upazila,
      address: r.address,
      note: r.note,
      items: r.items,
      subtotalBdt: Number(r.subtotal_bdt),
      discountBdt: Number(r.discount_bdt),
      deliveryFeeBdt: Number(r.delivery_fee_bdt),
      totalBdt: Number(r.total_bdt),
      couponCode: r.coupon_code || undefined,
      paymentMethod: 'COD',
      status: r.status,
      riskLevel: r.risk_level,
      riskReasons: r.risk_reasons || [],
      courierPartner: r.courier_partner || undefined,
      courierTrackingId: r.courier_tracking_id || undefined,
      createdAt: new Date(r.created_at).toISOString(),
      updatedAt: new Date(r.updated_at).toISOString(),
    };
    const catalog = await loadPublicCatalogFromDb();
    const pdf = generateInvoicePdf(order, catalog.settings);
    const safeId = order.id.replace(/[^A-Za-z0-9_-]/g, '');
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="CHAIR-ANGAN-Invoice-${safeId}.pdf"`);
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Length', String(pdf.byteLength));
    res.end(Buffer.from(pdf));
  } catch {
    res.status(500).json({ ok: false, error: 'Could not generate invoice.' });
  }
});

app.put('/api/account/profile', async (req, res) => {
  const session = requireAuth(req, res);
  if (!session) return;
  if (!isDatabaseConfigured()) {
    res.status(503).json({ ok: false, error: 'DATABASE_URL is not configured.' });
    return;
  }

  const parsed = ProfileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid profile.' });
    return;
  }

  try {
    await ensureDatabaseSchema();
    const d = parsed.data;
    await getDbPool().query(
      `UPDATE chair_angan_users
       SET name = $1, phone = $2, default_division = $3, default_district = $4, default_upazila = $5, default_address = $6, updated_at = NOW()
       WHERE id = $7`,
      [d.name, d.phone, d.division, d.district, d.upazila, d.address, session.userId]
    );
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to update profile.' });
  }
});

app.post('/api/contact', contactLimiter, async (req, res) => {
  if (!isDatabaseConfigured()) {
    res.status(503).json({ ok: false, error: 'DATABASE_URL is not configured.' });
    return;
  }
  const parsed = ContactSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid input.' });
    return;
  }
  const session = getRequestSession(req);
  try {
    await ensureDatabaseSchema();
    const id = `msg-${Date.now()}-${crypto.randomInt(100, 999)}`;
    await getDbPool().query(
      `INSERT INTO chair_angan_contact_messages (id, user_id, name, phone, email, message, is_read, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, false, NOW())`,
      [
        id,
        session && session.userId !== 'env-admin' ? session.userId : null,
        parsed.data.name,
        parsed.data.phone,
        parsed.data.email,
        parsed.data.message,
      ]
    );
    res.status(201).json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to submit message.' });
  }
});

// =========================================================================
// 6. ADMIN ORDERS, BLOCKLIST & 1-TAP COURIER BOOKING (Steadfast / Pathao / RedX)
// =========================================================================
app.get('/api/admin/bootstrap', async (req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  if (!isDatabaseConfigured()) {
    res.json({ ok: true, orders: [], blockedPhones: [], contactMessages: [] });
    return;
  }

  try {
    await ensureDatabaseSchema();
    const db = getDbPool();
    const [ordersRes, blockedRes, msgRes] = await Promise.all([
      db.query('SELECT * FROM chair_angan_orders ORDER BY created_at DESC LIMIT 500'),
      db.query('SELECT * FROM chair_angan_blocked_phones ORDER BY created_at DESC'),
      db.query('SELECT * FROM chair_angan_contact_messages ORDER BY created_at DESC LIMIT 200'),
    ]);

    res.json({
      ok: true,
      orders: ordersRes.rows.map((r) => ({
        id: r.id,
        customerUserId: r.user_id,
        customerEmail: r.customer_email,
        customerName: r.customer_name,
        phone: r.phone,
        division: r.division,
        district: r.district,
        upazila: r.upazila,
        address: r.address,
        note: r.note,
        items: r.items,
        subtotalBdt: r.subtotal_bdt,
        discountBdt: r.discount_bdt,
        deliveryFeeBdt: r.delivery_fee_bdt,
        totalBdt: r.total_bdt,
        couponCode: r.coupon_code || undefined,
        paymentMethod: 'COD',
        status: r.status,
        riskLevel: r.risk_level,
        riskReasons: r.risk_reasons || [],
        courierPartner: r.courier_partner || undefined,
        courierTrackingId: r.courier_tracking_id || undefined,
        createdAt: new Date(r.created_at).toISOString(),
        updatedAt: new Date(r.updated_at).toISOString(),
      })),
      blockedPhones: blockedRes.rows.map((b) => ({
        id: b.id,
        phone: b.phone,
        reason: b.reason,
        createdAt: new Date(b.created_at).toISOString(),
      })),
      contactMessages: msgRes.rows.map((m) => ({
        id: m.id,
        name: m.name,
        phone: m.phone,
        email: m.email,
        message: m.message,
        isRead: m.is_read,
        createdAt: new Date(m.created_at).toISOString(),
      })),
    });
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to load admin data.' });
  }
});

app.patch('/api/admin/orders/:id/status', async (req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const parsed = OrderStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid status.' });
    return;
  }
  try {
    await ensureDatabaseSchema();
    await getDbPool().query(
      'UPDATE chair_angan_orders SET status = $1, updated_at = NOW() WHERE id = $2',
      [parsed.data.status, req.params.id]
    );
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to update order status.' });
  }
});

app.patch('/api/admin/orders/:id', async (req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const parsed = AdminOrderEditSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: parsed.error.issues[0]?.message || 'Invalid order edit.' });
    return;
  }
  if (!isDatabaseConfigured()) { res.status(503).json({ ok: false, error: 'DATABASE_URL is not configured.' }); return; }
  try {
    await ensureDatabaseSchema();
    const db = getDbPool();
    const { rows } = await db.query('SELECT coupon_code FROM chair_angan_orders WHERE id = $1 LIMIT 1', [req.params.id]);
    if (rows.length === 0) { res.status(404).json({ ok: false, error: 'Order not found.' }); return; }
    // Totals recalculated server-side from catalog; client prices never trusted.
    const catalog = await loadPublicCatalogFromDb();
    const totals = computeOrderTotals(parsed.data.items, catalog.products, rows[0].coupon_code || '', catalog.coupons);
    if (totals.items.length === 0) { res.status(400).json({ ok: false, error: 'Selected products are unavailable.' }); return; }
    const d = parsed.data;
    await db.query(
      `UPDATE chair_angan_orders SET customer_name=$1, phone=$2, division=$3, district=$4, upazila=$5,
       address=$6, note=$7, status=$8, items=$9::jsonb, subtotal_bdt=$10, discount_bdt=$11,
       delivery_fee_bdt=0, total_bdt=$12, updated_at=NOW() WHERE id=$13`,
      [d.customerName, d.phone, d.division, d.district, d.upazila, d.address, d.note, d.status,
       JSON.stringify(totals.items), totals.subtotalBdt, totals.discountBdt,
       Math.max(0, totals.subtotalBdt - totals.discountBdt), req.params.id]
    );
    res.json({ ok: true, items: totals.items, subtotalBdt: totals.subtotalBdt, discountBdt: totals.discountBdt, totalBdt: Math.max(0, totals.subtotalBdt - totals.discountBdt) });
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to update order.' });
  }
});

app.post('/api/admin/orders/bulk-delete', async (req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  if (!isDatabaseConfigured()) { res.status(503).json({ ok: false, error: 'DATABASE_URL is not configured.' }); return; }
  const ids = Array.isArray(req.body?.ids) ? [...new Set(req.body.ids.filter((x: unknown) => typeof x === 'string' && x.length > 0))] : [];
  if (ids.length === 0 || ids.length > 100) { res.status(400).json({ ok: false, error: 'ids must be 1-100 order ids.' }); return; }
  try {
    await ensureDatabaseSchema();
    const result = await getDbPool().query('DELETE FROM chair_angan_orders WHERE id = ANY($1::text[])', [ids]);
    res.json({ ok: true, deleted: result.rowCount });
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to delete orders.' });
  }
});

app.delete('/api/admin/orders/:id', async (req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  if (!isDatabaseConfigured()) { res.status(503).json({ ok: false, error: 'DATABASE_URL is not configured.' }); return; }
  try {
    await ensureDatabaseSchema();
    const result = await getDbPool().query('DELETE FROM chair_angan_orders WHERE id = $1', [req.params.id]);
    if (result.rowCount === 0) { res.status(404).json({ ok: false, error: 'Order not found.' }); return; }
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to delete order.' });
  }
});

async function bookWithBangladeshCourier(
  order: {
    id: string;
    customer_name: string;
    phone: string;
    district: string;
    upazila: string;
    address: string;
    total_bdt: number;
    note: string;
  },
  partner: CourierPartner
): Promise<{ ok: boolean; trackingId?: string; error?: string }> {
  if (partner === 'Own Delivery') {
    return { ok: true, trackingId: `OWN-${order.id.slice(-6)}` };
  }

  // Strictly hardcoded official courier API endpoints (SSRF Prevention)
  if (partner === 'Steadfast') {
    const apiKey = (process.env.STEADFAST_API_KEY || '').trim();
    const secretKey = (process.env.STEADFAST_SECRET_KEY || '').trim();
    if (!apiKey || !secretKey) {
      return { ok: false, error: 'STEADFAST_API_KEY / STEADFAST_SECRET_KEY not set in server .env' };
    }
    const r = await fetch('https://portal.packzy.com/api/v1/create_order', {
      method: 'POST',
      headers: {
        'Api-Key': apiKey,
        'Secret-Key': secretKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        invoice: order.id,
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
    const token = (process.env.REDX_API_TOKEN || '').trim();
    if (!token) return { ok: false, error: 'REDX_API_TOKEN not set in server .env' };
    const r = await fetch('https://openapi.redx.com.bd/v1.0.0-beta/parcel', {
      method: 'POST',
      headers: {
        'API-ACCESS-TOKEN': `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        customer_name: order.customer_name,
        customer_phone: order.phone,
        delivery_area: order.upazila,
        customer_address: `${order.address}, ${order.upazila}, ${order.district}`,
        merchant_invoice_id: order.id,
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
    const clientId = (process.env.PATHAO_CLIENT_ID || '').trim();
    const clientSecret = (process.env.PATHAO_CLIENT_SECRET || '').trim();
    const username = (process.env.PATHAO_USERNAME || '').trim();
    const password = (process.env.PATHAO_PASSWORD || '').trim();
    const storeId = Number((process.env.PATHAO_STORE_ID || '0').trim());
    if (!clientId || !clientSecret || !username || !password || !storeId) {
      return { ok: false, error: 'Pathao API credentials / PATHAO_STORE_ID not set in server .env' };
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
        merchant_order_id: order.id,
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

app.post('/api/admin/orders/:id/book-courier', async (req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;

  const parsed = BookCourierSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid courier booking payload.' });
    return;
  }

  try {
    await ensureDatabaseSchema();
    const db = getDbPool();
    const { rows } = await db.query('SELECT * FROM chair_angan_orders WHERE id = $1 LIMIT 1', [req.params.id]);
    if (!rows[0]) {
      res.status(404).json({ ok: false, error: 'Order not found.' });
      return;
    }

    let trackingId = parsed.data.manualTrackingId || '';
    if (!trackingId) {
      const booked = await bookWithBangladeshCourier(rows[0], parsed.data.partner);
      if (!booked.ok || !booked.trackingId) {
        res.status(400).json({ ok: false, error: booked.error || 'Courier booking failed.' });
        return;
      }
      trackingId = booked.trackingId;
    }

    await db.query(
      `UPDATE chair_angan_orders
       SET courier_partner = $1,
           courier_tracking_id = $2,
           status = CASE WHEN status IN ('Pending', 'Confirmed') THEN 'Shipped' ELSE status END,
           updated_at = NOW()
       WHERE id = $3`,
      [parsed.data.partner, trackingId, req.params.id]
    );

    res.json({ ok: true, trackingId });
  } catch {
    res.status(500).json({ ok: false, error: 'Courier booking request failed.' });
  }
});

app.post('/api/admin/blocked-phones', async (req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const parsed = BlockPhoneSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid phone number.' });
    return;
  }
  try {
    await ensureDatabaseSchema();
    const id = `blk-${Date.now()}`;
    await getDbPool().query(
      `INSERT INTO chair_angan_blocked_phones (id, phone, reason, created_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (phone) DO UPDATE SET reason = EXCLUDED.reason`,
      [id, parsed.data.phone, parsed.data.reason]
    );
    res.status(201).json({ ok: true, id });
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to block phone number.' });
  }
});

app.delete('/api/admin/blocked-phones/:id', async (req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  try {
    await ensureDatabaseSchema();
    await getDbPool().query('DELETE FROM chair_angan_blocked_phones WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to unblock phone number.' });
  }
});

app.patch('/api/admin/messages/:id/read', async (req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  try {
    await ensureDatabaseSchema();
    await getDbPool().query('UPDATE chair_angan_contact_messages SET is_read = true WHERE id = $1', [
      req.params.id,
    ]);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to update message.' });
  }
});

app.delete('/api/admin/messages/:id', async (req, res) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  if (!isDatabaseConfigured()) { res.status(503).json({ ok: false, error: 'DATABASE_URL is not configured.' }); return; }
  try {
    await ensureDatabaseSchema();
    await getDbPool().query('DELETE FROM chair_angan_contact_messages WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Failed to delete message.' });
  }
});

// =========================================================================
// 7. META CONVERSIONS API SERVER PROXY (Zero Browser Token Exposure)
// =========================================================================
// Purchase events are sent ONLY server-side after a real order is created
// (sendServerPurchaseEvent below). The public endpoint accepts just
// non-Purchase funnel events, so nobody can forge Purchase conversions.
async function sendCapiEvent(event: {
  eventName: string;
  eventId: string;
  pageUrl: string;
  valueBdt: number;
  userAgent: string;
}): Promise<void> {
  const pixelId = (process.env.META_PIXEL_ID || '').trim();
  const accessToken = (process.env.META_CAPI_ACCESS_TOKEN || '').trim();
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

function sendServerPurchaseEvent(req: Request, orderId: string, totalBdt: number): void {
  const origin = (process.env.APP_URL || '').trim().replace(/\/$/, '');
  void sendCapiEvent({
    eventName: 'Purchase',
    eventId: `purchase-${orderId}`,
    pageUrl: origin ? `${origin}/order-success/${orderId}` : `/order-success/${orderId}`,
    valueBdt: totalBdt,
    userAgent: req.headers['user-agent'] || '',
  }).catch(() => undefined);
}

app.post('/api/events/capi', capiLimiter, async (req, res) => {
  const pixelId = (process.env.META_PIXEL_ID || '').trim();
  const accessToken = (process.env.META_CAPI_ACCESS_TOKEN || '').trim();
  if (!pixelId || !accessToken) {
    res.json({ ok: true, skipped: true });
    return;
  }

  const schema = z.object({
    // Allowlist: Purchase is deliberately excluded (server-side only).
    eventName: z.enum(['PageView', 'ViewContent', 'AddToCart', 'InitiateCheckout', 'Search', 'Lead']),
    eventId: z.string().min(6).max(80),
    pageUrl: z.string().url().max(500),
    valueBdt: z.number().nonnegative().max(10_000_000).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid event payload.' });
    return;
  }

  try {
    await sendCapiEvent({
      eventName: parsed.data.eventName,
      eventId: parsed.data.eventId,
      pageUrl: parsed.data.pageUrl,
      valueBdt: parsed.data.valueBdt || 0,
      userAgent: req.headers['user-agent'] || '',
    });
    res.json({ ok: true });
  } catch {
    res.json({ ok: false });
  }
});

// =========================================================================
// 8. STATIC VITE SPA SERVING (Hostinger Production Ready)
// =========================================================================
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(
    '/assets',
    express.static(path.join(distDir, 'assets'), {
      maxAge: '365d',
      immutable: true,
    })
  );

  // Server-render Google/Bing ownership verification metas into index.html.
  // Verifiers read served HTML without running SPA JS, so the client-side
  // SeoHead tags alone fail verification. Codes come from CMS marketing
  // settings in DB, cached briefly so admin edits go live within a minute.
  const indexHtmlPath = path.join(distDir, 'index.html');
  let verificationCache: { at: number; marketing: VerificationTags } | null = null;
  async function loadVerificationTags(): Promise<VerificationTags> {
    if (verificationCache && Date.now() - verificationCache.at < 60_000) {
      return verificationCache.marketing;
    }
    let marketing: VerificationTags = INITIAL_CMS_STATE.settings.marketing;
    try {
      if (isDatabaseConfigured()) {
        await ensureDatabaseSchema();
        const { rows } = await getDbPool().query<{ marketing: VerificationTags | null }>(
          `SELECT payload->'settings'->'marketing' AS marketing
             FROM chair_angan_cms_documents WHERE key = $1 LIMIT 1`,
          ['public_catalog']
        );
        if (rows[0]?.marketing) marketing = rows[0].marketing;
      }
    } catch {
      // DB hiccup: serve HTML without tags rather than failing the page.
    }
    verificationCache = { at: Date.now(), marketing };
    return marketing;
  }

  async function serveIndexHtml(req: Request, res: Response) {
    try {
      const [html, marketing] = await Promise.all([
        fs.promises.readFile(indexHtmlPath, 'utf8'),
        loadVerificationTags(),
      ]);
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      // index.html carries the homepage canonical; rewrite it (and og:url)
      // to this route so each page self-canonicalises in the served HTML.
      res.send(injectCanonical(injectVerificationTags(html, marketing), req.path));
    } catch {
      res.sendFile(indexHtmlPath);
    }
  }

  app.get(['/', '/index.html'], serveIndexHtml);
  app.use(express.static(distDir, { maxAge: '1h', index: false }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      next();
      return;
    }
    void serveIndexHtml(req, res);
  });
}

// Safe Generic Error Handler (Zero Stack Traces / SQL Leaks to Clients)
app.use((_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  res.status(500).json({ ok: false, error: 'An unexpected server error occurred.' });
});

const port = Number(process.env.PORT || 3000);
app.listen(port, '0.0.0.0', () => {
  console.log(`CHAIR ANGAN hardened server listening on port ${port}`);
});
