import type { CmsState, CourierPartner, MarketingConfig } from '../types/cms';

const STORAGE_KEY = 'chair_angan_cms_v2';

const SUPABASE_URL = (import.meta.env?.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const SUPABASE_ANON_KEY = (import.meta.env?.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

/**
 * Allowlists strictly public browser-safe marketing IDs.
 * Strips any legacy secret keys so private credentials are never persisted
 * in localStorage or synced to public site_settings.
 */
export function sanitizePublicMarketingConfig(
  raw: Partial<MarketingConfig> | Record<string, unknown> | undefined,
  fallback: MarketingConfig
): MarketingConfig {
  const src = (raw || {}) as Record<string, unknown>;
  return {
    metaPixelId: typeof src.metaPixelId === 'string' ? src.metaPixelId : fallback.metaPixelId,
    metaTestEventCode:
      typeof src.metaTestEventCode === 'string' ? src.metaTestEventCode : fallback.metaTestEventCode,
    metaCapiEndpoint:
      typeof src.metaCapiEndpoint === 'string' ? src.metaCapiEndpoint : fallback.metaCapiEndpoint,
    ga4MeasurementId:
      typeof src.ga4MeasurementId === 'string' ? src.ga4MeasurementId : fallback.ga4MeasurementId,
    gtmContainerId:
      typeof src.gtmContainerId === 'string' ? src.gtmContainerId : fallback.gtmContainerId,
    googleSearchConsoleTag:
      typeof src.googleSearchConsoleTag === 'string'
        ? src.googleSearchConsoleTag
        : fallback.googleSearchConsoleTag,
    bingWebmasterTag:
      typeof src.bingWebmasterTag === 'string' ? src.bingWebmasterTag : fallback.bingWebmasterTag,
  };
}

/**
 * Strips any legacy secret fields from settings before persisting locally or to Supabase.
 */
function stripLegacySecrets(state: CmsState, fallbackMarketing: MarketingConfig): CmsState {
  const { courier: _legacyCourier, ...safeSettings } = state.settings as CmsState['settings'] & {
    courier?: unknown;
  };
  void _legacyCourier;
  return {
    ...state,
    settings: {
      ...safeSettings,
      marketing: sanitizePublicMarketingConfig(state.settings.marketing, fallbackMarketing),
    },
  };
}

/**
 * Loads CMS state from localStorage fallback, automatically scrubbing any legacy secret keys.
 */
export function loadLocalCmsState(fallback: CmsState): CmsState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CmsState>;
    const merged: CmsState = {
      ...fallback,
      ...parsed,
      settings: {
        ...fallback.settings,
        ...(parsed.settings || {}),
        theme: { ...fallback.settings.theme, ...(parsed.settings?.theme || {}) },
        marketing: sanitizePublicMarketingConfig(
          parsed.settings?.marketing,
          fallback.settings.marketing
        ),
      },
      homeSections: { ...fallback.homeSections, ...(parsed.homeSections || {}) },
      builtInPages: { ...fallback.builtInPages, ...(parsed.builtInPages || {}) },
    };
    // Strip legacy demo seed rows persisted by older builds (admin starts fresh).
    const DEMO_ORDER_IDS = new Set(['CA-261201','CA-261202','CA-261203','CA-261204','CA-261205']);
    merged.orders = (merged.orders || []).filter((o) => !DEMO_ORDER_IDS.has(o.id));
    merged.blockedPhones = (merged.blockedPhones || []).filter((b) => b.id !== 'blk-1');
    merged.contactMessages = (merged.contactMessages || []).filter((m) => m.id !== 'msg-1' && m.id !== 'msg-2');
    merged.analyticsEvents = (merged.analyticsEvents || []).filter((e) => !/^ae-[0-9]+$/.test(e.id));
    return stripLegacySecrets(merged, fallback.settings.marketing);
  } catch {
    return fallback;
  }
}

export function saveLocalCmsState(state: CmsState): void {
  try {
    const sanitized = stripLegacySecrets(state, state.settings.marketing);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore quota errors in private browsing modes
  }
}

/**
 * Decodes a JWT payload segment safely (base64url -> JSON) without external dependencies.
 */
export function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const jsonStr =
      typeof atob === 'function'
        ? atob(padded)
        : Buffer.from(padded, 'base64').toString('utf8');
    return JSON.parse(jsonStr) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export interface SupabaseAuthTokenResponse {
  access_token?: string;
  user?: {
    id?: string;
    email?: string;
    app_metadata?: {
      role?: string;
      [key: string]: unknown;
    };
  };
  error_description?: string;
  msg?: string;
}

/**
 * Pure admin role verification on Supabase Auth sign-in response.
 * Requires app_metadata.role === 'admin' on the returned user object (and matching JWT claim if present).
 */
export function verifyAdminAuthPayload(
  data: SupabaseAuthTokenResponse | null | undefined
): { ok: boolean; accessToken?: string; error?: string } {
  if (!data?.access_token) {
    return {
      ok: false,
      error: data?.error_description || data?.msg || 'Invalid credentials.',
    };
  }

  const userRole = data.user?.app_metadata?.role;
  const jwtPayload = decodeJwtPayload(data.access_token);
  const jwtAppMeta = jwtPayload?.app_metadata as Record<string, unknown> | undefined;
  const jwtRole = typeof jwtAppMeta?.role === 'string' ? jwtAppMeta.role : undefined;

  const isAdminUser = userRole === 'admin';
  const isJwtConsistent = jwtRole === undefined ? isAdminUser : jwtRole === 'admin';

  if (!isAdminUser || !isJwtConsistent) {
    return {
      ok: false,
      error:
        'Access denied: this account does not have administrator privileges (app_metadata.role must be "admin").',
    };
  }

  return { ok: true, accessToken: data.access_token };
}

/**
 * Supabase Auth password sign-in with strict admin role enforcement.
 */
export async function supabaseSignInWithPassword(
  email: string,
  password: string
): Promise<{ ok: boolean; accessToken?: string; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase environment variables are not configured.' };
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json()) as SupabaseAuthTokenResponse;
    if (!res.ok) {
      return { ok: false, error: data?.error_description || data?.msg || 'Invalid credentials.' };
    }
    return verifyAdminAuthPayload(data);
  } catch {
    return { ok: false, error: 'Unable to reach Supabase Auth server.' };
  }
}

/**
 * Updates the currently signed-in admin's password exclusively via Supabase Auth.
 * Never persists passwords in code or localStorage.
 */
export async function supabaseUpdateAdminPassword(
  newPassword: string,
  accessToken: string | null
): Promise<{ ok: boolean; error?: string }> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error: 'Connect Supabase Auth (.env) to change your administrator password.',
    };
  }
  if (!accessToken || accessToken.startsWith('preview-session-')) {
    return {
      ok: false,
      error: 'A valid Supabase administrator session is required to update the password.',
    };
  }
  if (newPassword.length < 8) {
    return { ok: false, error: 'Password must be at least 8 characters long.' };
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
      method: 'PUT',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ password: newPassword }),
    });
    const data = (await res.json().catch(() => ({}))) as { msg?: string; message?: string; error_description?: string };
    if (!res.ok) {
      return {
        ok: false,
        error: data?.error_description || data?.msg || data?.message || 'Unable to update password.',
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Unable to reach Supabase Auth server.' };
  }
}

/**
 * Syncs strictly public site settings snapshot to Supabase if an authenticated admin token exists.
 */
export async function syncSettingsToSupabase(
  state: CmsState,
  accessToken?: string | null
): Promise<void> {
  if (!isSupabaseConfigured() || !accessToken) return;
  try {
    const publicMarketing = sanitizePublicMarketingConfig(
      state.settings.marketing,
      state.settings.marketing
    );
    await fetch(`${SUPABASE_URL}/rest/v1/site_settings`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates',
      },
      body: JSON.stringify({
        id: 'default',
        brand_name: state.settings.brandName,
        address: state.settings.address,
        phone: state.settings.phone,
        whatsapp: state.settings.whatsappNumber,
        messenger_url: state.settings.messengerUrl,
        email: state.settings.email,
        theme_config: state.settings.theme,
        marketing_config: publicMarketing,
      }),
    });
  } catch {
    // Silent fallback — localStorage already persisted the update
  }
}

/**
 * Server-side Edge Function courier booking proxy (uses Deno.env.get courier secrets on server).
 */
export async function supabaseBookCourier(
  orderId: string,
  partner: Exclude<CourierPartner, 'Own Delivery'>,
  accessToken?: string | null
): Promise<{ ok: boolean; trackingId?: string; error?: string }> {
  if (!isSupabaseConfigured() || !accessToken) {
    return {
      ok: false,
      error: 'Admin Supabase session required to invoke server-side courier-book proxy.',
    };
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/courier-book`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ orderId, partner }),
    });
    const data = (await res.json()) as { ok?: boolean; trackingId?: string; error?: string };
    if (!res.ok || !data?.ok || !data?.trackingId) {
      return { ok: false, error: data?.error || 'Courier booking proxy rejected request.' };
    }
    return { ok: true, trackingId: data.trackingId };
  } catch {
    return { ok: false, error: 'Unable to reach courier-book Edge Function.' };
  }
}

export interface VerifiedOrderRpcInput {
  customerName: string;
  phone: string;
  division: string;
  district: string;
  upazila: string;
  address: string;
  note: string;
  items: Array<{ productId: string; variantName?: string; quantity: number }>;
  couponCode?: string;
  honeypot?: string;
  deviceToken?: string;
}

/**
 * Invokes the server-authoritative PostgreSQL RPC `public.create_verified_order(...)`.
 */
export async function supabaseCreateVerifiedOrder(
  input: VerifiedOrderRpcInput
): Promise<{
  ok: boolean;
  data?: {
    id: string;
    status: string;
    subtotal_bdt: number;
    discount_bdt: number;
    delivery_fee_bdt: number;
    total_bdt: number;
    coupon_code: string | null;
    created_at: string;
  };
  error?: string;
}> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase not configured.' };
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/create_verified_order`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_customer_name: input.customerName,
        p_phone: input.phone,
        p_division: input.division,
        p_district: input.district,
        p_upazila: input.upazila,
        p_address: input.address,
        p_note: input.note,
        p_items: input.items,
        p_coupon_code: input.couponCode || null,
        p_honeypot: input.honeypot || '',
        p_device_token: input.deviceToken || null,
      }),
    });
    const body = await res.json();
    if (!res.ok) {
      return { ok: false, error: body?.message || body?.error || 'Order verification failed.' };
    }
    return { ok: true, data: body };
  } catch {
    return { ok: false, error: 'Unable to reach order verification service.' };
  }
}

export interface PublicOrderTrackingRow {
  id: string;
  status: string;
  courier_partner: string | null;
  courier_tracking_id: string | null;
  created_at: string;
  total_bdt: number;
}

/**
 * Invokes the PII-safe PostgreSQL RPC `public.track_order_public(p_order_id, p_phone)`.
 * Requires BOTH Order ID and normalized phone number to match.
 */
export async function supabaseTrackOrderPublic(
  orderId: string,
  phone: string
): Promise<{ ok: boolean; order?: PublicOrderTrackingRow | null; error?: string }> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase not configured.' };
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/track_order_public`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        p_order_id: orderId.trim(),
        p_phone: phone.trim(),
      }),
    });
    const rows = (await res.json()) as PublicOrderTrackingRow[];
    if (!res.ok) {
      return { ok: false, error: 'Unable to verify tracking details.' };
    }
    return { ok: true, order: Array.isArray(rows) && rows.length > 0 ? rows[0] : null };
  } catch {
    return { ok: false, error: 'Unable to reach order tracking service.' };
  }
}
