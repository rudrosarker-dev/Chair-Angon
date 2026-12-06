import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { INITIAL_CMS_STATE } from '../data/seedData';
import type {
  AnalyticsEvent,
  AnalyticsEventName,
  BlockedPhone,
  CartItem,
  Category,
  CmsState,
  ContactMessage,
  Coupon,
  CourierPartner,
  CustomerAccount,
  CustomPage,
  MediaItem,
  Order,
  OrderStatus,
  Product,
} from '../types/cms';
import { evaluateOrderRisk, getOrCreateDeviceToken } from '../utils/antifraud';
import { computeOrderTotals } from '../utils/commerce';
import { loadLocalCmsState, saveLocalCmsState, syncSettingsToSupabase } from '../utils/supabaseAdapter';

const CART_STORAGE_KEY = 'chair_angan_cart_v1';
const LAST_ORDER_TS_KEY = 'chair_angan_last_order_ts';
// Non-sensitive UI profile cache (name/email/address only — ZERO session tokens!)
// Eliminates logged-out icon flicker on mobile/desktop refresh while HttpOnly cookie verifies on server.
const UI_PROFILE_CACHE_KEY = 'chair_angan_ui_profile_v1';
const OAUTH_READY_CACHE_KEY = 'chair_angan_oauth_ready_v1';
const UI_HINT_COOKIE_NAME = 'chair_angan_ui_hint';
const IS_HOSTED_PRODUCTION = import.meta.env.PROD && !__ENABLE_DEMO_MODE__;

function readUiHintCookie(): Partial<CustomerAccount> | null {
  if (typeof document === 'undefined') return null;
  for (const part of document.cookie.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    if (key !== UI_HINT_COOKIE_NAME) continue;
    try {
      const decoded = decodeURIComponent(part.slice(idx + 1).trim());
      const parsed = JSON.parse(decoded) as {
        name?: string;
        email?: string;
        avatarUrl?: string;
        role?: 'customer' | 'admin';
      };
      if (parsed && parsed.email && parsed.name) {
        return {
          id: `hint-${parsed.email}`,
          name: parsed.name,
          email: parsed.email,
          avatarUrl: parsed.avatarUrl,
          role: parsed.role || 'customer',
          isGoogleVerified: true,
        };
      }
    } catch {
      return null;
    }
  }
  return null;
}

function clearClientUiHintCookie(): void {
  if (typeof document === 'undefined') return;
  document.cookie = `${UI_HINT_COOKIE_NAME}=; Path=/; Max-Age=0; SameSite=Lax`;
}

function loadInitialCustomerProfile(): CustomerAccount | null {
  try {
    const raw = window.localStorage.getItem(UI_PROFILE_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CustomerAccount;
      if (parsed && parsed.email && parsed.name) return parsed;
    }
  } catch {
    // ignore
  }
  const hint = readUiHintCookie();
  if (hint && hint.email && hint.name) {
    const hydrated: CustomerAccount = {
      id: hint.id || `hint-${hint.email}`,
      name: hint.name,
      email: hint.email,
      avatarUrl: hint.avatarUrl,
      phone: '',
      division: 'Dhaka',
      district: 'Dhaka',
      upazila: 'Jatrabari',
      address: '',
      role: hint.role || 'customer',
      isGoogleVerified: true,
    };
    try {
      window.localStorage.setItem(UI_PROFILE_CACHE_KEY, JSON.stringify(hydrated));
    } catch {
      // ignore
    }
    return hydrated;
  }
  return null;
}

export interface ToastItem {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
  actionLabel?: string;
  onAction?: () => void;
  onDismiss?: () => void;
}

export interface BackendStatus {
  checked: boolean;
  backendActive: boolean;
  dbConfigured: boolean;
  googleOAuthConfigured: boolean;
}

export interface AdminJumpTarget {
  tab:
    | 'dashboard'
    | 'orders'
    | 'products'
    | 'coupons'
    | 'navigation'
    | 'content'
    | 'media'
    | 'theme'
    | 'customers'
    | 'marketing'
    | 'settings';
  builderNode?: string;
  customPageSlug?: string;
}

interface PlaceOrderInput {
  customerName: string;
  phone: string;
  division: string;
  district: string;
  upazila: string;
  address: string;
  note: string;
  honeypot?: string;
}

interface CmsContextValue {
  state: CmsState;
  updateState: (updater: (prev: CmsState) => CmsState) => void;
  resetToDemoSeed: () => void;
  backendStatus: BackendStatus;

  // Customer Google Auth & Profile (Session via HttpOnly cookie on backend; zero tokens in localStorage)
  customerUser: CustomerAccount | null;
  customerOrders: Order[];
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  triggerGoogleSignIn: (returnPath?: string) => void;
  signInWithGooglePreview: (name: string, email: string) => void;
  updateCustomerProfile: (patch: {
    name: string;
    phone: string;
    division: string;
    district: string;
    upazila: string;
    address: string;
  }) => Promise<void>;
  signOutCustomer: () => Promise<void>;

  // Cart & Coupon
  cart: CartItem[];
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  appliedCouponCode: string;
  setAppliedCouponCode: (code: string) => void;
  cartTotals: ReturnType<typeof computeOrderTotals>;
  cartCount: number;
  addToCart: (productId: string, variantId?: string, quantity?: number, openDrawer?: boolean) => void;
  updateCartQty: (productId: string, variantId: string | undefined, quantity: number) => void;
  removeFromCart: (productId: string, variantId: string | undefined) => void;
  clearCart: () => void;

  // Quick View Product Modal
  quickViewProduct: Product | null;
  setQuickViewProduct: (p: Product | null) => void;

  // Storefront Mutations
  placeOrder: (input: PlaceOrderInput) => Promise<{ ok: boolean; order?: Order; error?: string }>;
  submitContactMessage: (msg: { name: string; phone: string; email: string; message: string }) => void;

  // Admin Helpers
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  editOrder: (orderId: string, patch: {
    customerName: string; phone: string; division: string; district: string;
    upazila: string; address: string; note: string; status: OrderStatus;
    items: Array<{ productId: string; variantName?: string; quantity: number }>;
  }) => Promise<boolean>;
  deleteOrder: (orderId: string) => Promise<boolean>;
  bulkDeleteOrders: (ids: string[]) => Promise<boolean>;
  bulkDeleteProducts: (ids: string[]) => void;
  bulkDeleteCoupons: (ids: string[]) => void;
  bulkDeleteMediaItems: (ids: string[]) => void;
  bulkDeleteContactMessages: (ids: string[]) => void;
  bulkUnblockPhones: (ids: string[]) => void;
  assignCourier: (orderId: string, partner: CourierPartner, trackingId: string) => void;
  blockPhoneNumber: (phone: string, reason: string) => void;
  unblockPhoneNumber: (id: string) => void;
  deleteContactMessage: (id: string) => void;
  saveProduct: (product: Product) => void;
  deleteProduct: (id: string) => void;
  saveCategory: (category: Category) => void;
  deleteCategory: (id: string) => void;
  saveCoupon: (coupon: Coupon) => void;
  deleteCoupon: (id: string) => void;
  saveCustomPage: (page: CustomPage) => void;
  deleteCustomPage: (id: string) => void;
  addMediaItem: (item: MediaItem) => void;
  deleteMediaItem: (id: string) => void;
  markMessageRead: (id: string) => void;

  // Cross-module navigation inside Admin (e.g. Menu -> Edit Destination Page)
  adminJumpTarget: AdminJumpTarget | null;
  setAdminJumpTarget: (target: AdminJumpTarget | null) => void;

  // Analytics & Tracking Engine
  trackEvent: (
    eventName: AnalyticsEventName,
    opts?: {
      pagePath?: string;
      productSlug?: string;
      valueBdt?: number;
      dwellSeconds?: number;
      scrollDepth?: number;
    }
  ) => string;

  // Admin Session (in-memory boolean / HttpOnly cookie; zero tokens in localStorage)
  adminToken: string | null;
  isAdminAuthenticated: boolean;
  setAdminSession: (token: string | null) => void;

  // Toasts
  toasts: ToastItem[];
  pushToast: (message: string, tone?: 'success' | 'error' | 'info', opts?: { actionLabel?: string; onAction?: () => void; onDismiss?: () => void; durationMs?: number }) => void;
  dismissToast: (id: string) => void;
}

const CmsContext = createContext<CmsContextValue | null>(null);

function detectReferrerSource(): string {
  const params = new URLSearchParams(window.location.search);
  const utm = (params.get('utm_source') || '').toLowerCase();
  const ref = (document.referrer || '').toLowerCase();
  const combined = `${utm} ${ref}`;

  if (combined.includes('chatgpt.com') || combined.includes('openai')) return 'ChatGPT';
  if (combined.includes('perplexity.ai')) return 'Perplexity';
  if (combined.includes('gemini.google.com')) return 'Gemini';
  if (combined.includes('claude.ai')) return 'Claude';
  if (combined.includes('copilot.microsoft.com')) return 'Copilot';
  if (combined.includes('facebook') || combined.includes('fbclid') || combined.includes('fb'))
    return 'Facebook Ads';
  if (combined.includes('instagram') || combined.includes('ig')) return 'Instagram Ads';
  if (combined.includes('google')) return 'Google Search';
  return 'Direct';
}

function createEventUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function CmsProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<CmsState>(() => loadLocalCmsState(INITIAL_CMS_STATE));
  const [backendStatus, setBackendStatus] = useState<BackendStatus>(() => {
    let cachedOAuth = IS_HOSTED_PRODUCTION;
    try {
      if (window.localStorage.getItem(OAUTH_READY_CACHE_KEY) === '1') {
        cachedOAuth = true;
      }
    } catch {
      // ignore
    }
    return {
      checked: false,
      backendActive: cachedOAuth,
      dbConfigured: cachedOAuth,
      googleOAuthConfigured: cachedOAuth,
    };
  });

  const [customerUser, setCustomerUser] = useState<CustomerAccount | null>(() =>
    loadInitialCustomerProfile()
  );
  const [remoteMyOrders, setRemoteMyOrders] = useState<Order[]>([]);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(CART_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as CartItem[]) : [];
    } catch {
      return [];
    }
  });
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminJumpTarget, setAdminJumpTarget] = useState<AdminJumpTarget | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const stateRef = useRef(state);
  stateRef.current = state;

  const pushToast = useCallback(
    (message: string, tone: 'success' | 'error' | 'info' = 'success',
     opts?: { actionLabel?: string; onAction?: () => void; onDismiss?: () => void; durationMs?: number }) => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone, actionLabel: opts?.actionLabel, onAction: opts?.onAction, onDismiss: opts?.onDismiss }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, opts?.durationMs ?? 3600);
      return id;
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => {
      const t = prev.find((item) => item.id === id);
      t?.onDismiss?.();
      return prev.filter((item) => item.id !== id);
    });
  }, []);

  // Delayed-commit deletes: item hidden instantly, real delete after 10s.
  // Undo restores; pagehide/close flushes pending commits (keepalive fetch).
  const pendingDeletesRef = useRef(new Map<string, { commit: (flush?: boolean) => void; timer: number }>());
  useEffect(() => {
    const flush = () => { pendingDeletesRef.current.forEach((p) => p.commit(true)); };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, []);
  const scheduleUndoDelete = useCallback(
    (label: string, restore: () => void, commit: (flush?: boolean) => void) => {
      const key = `del-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      let settled = false;
      const finish = (flush = false) => {
        if (settled) return; settled = true;
        const p = pendingDeletesRef.current.get(key);
        if (p) window.clearTimeout(p.timer);
        pendingDeletesRef.current.delete(key);
        commit(flush);
      };
      const timer = window.setTimeout(() => finish(false), 10000);
      pendingDeletesRef.current.set(key, { commit: finish, timer });
      pushToast(`${label} — ১০ সেকেন্ডের মধ্যে ফেরত আনা যাবে`, 'info', {
        durationMs: 10000, actionLabel: 'Undo',
        onAction: () => {
          if (settled) return; settled = true;
          window.clearTimeout(timer); pendingDeletesRef.current.delete(key); restore();
        },
        onDismiss: () => finish(false),
      });
    },
    [pushToast]
  );

  // Probe backend health, catalog, & HttpOnly session in ONE parallel roundtrip on boot
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [healthRes, pubRes, meRes] = await Promise.all([
          fetch('/api/health', { credentials: 'same-origin' }),
          fetch('/api/cms/public', { credentials: 'same-origin' }),
          fetch('/api/auth/me', { credentials: 'same-origin' }),
        ]);

        if (!healthRes.ok) throw new Error('No API');
        const health = (await healthRes.json()) as {
          ok?: boolean;
          backend?: boolean;
          dbConfigured?: boolean;
          googleOAuthConfigured?: boolean;
        };
        if (!health.ok || !health.backend) throw new Error('Not backend');
        if (cancelled) return;

        const oauthReady = Boolean(health.googleOAuthConfigured);
        try {
          if (oauthReady) window.localStorage.setItem(OAUTH_READY_CACHE_KEY, '1');
          else window.localStorage.removeItem(OAUTH_READY_CACHE_KEY);
        } catch {
          // ignore
        }

        setBackendStatus({
          checked: true,
          backendActive: true,
          dbConfigured: Boolean(health.dbConfigured),
          googleOAuthConfigured: oauthReady,
        });

        if (pubRes.ok) {
          const pubJson = (await pubRes.json()) as { ok?: boolean; catalog?: Partial<CmsState> };
          if (pubJson.ok && pubJson.catalog && !cancelled) {
            setState((prev) => {
              const merged = { ...prev, ...pubJson.catalog };
              saveLocalCmsState(merged);
              return merged;
            });
          }
        }

        if (meRes.ok) {
          const meJson = (await meRes.json()) as { ok?: boolean; user?: CustomerAccount | null };
          if (!cancelled && meJson.user) {
            setCustomerUser(meJson.user);
            try {
              window.localStorage.setItem(UI_PROFILE_CACHE_KEY, JSON.stringify(meJson.user));
            } catch {
              // ignore
            }
            if (meJson.user.role === 'admin') {
              setAdminToken('cookie-session');
            }
          } else if (!cancelled) {
            setCustomerUser(null);
            clearClientUiHintCookie();
            try {
              window.localStorage.removeItem(UI_PROFILE_CACHE_KEY);
            } catch {
              // ignore
            }
          }
        }
      } catch {
        if (!cancelled) {
          setBackendStatus({
            checked: true,
            backendActive: false,
            dbConfigured: false,
            googleOAuthConfigured: false,
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Load authenticated customer's own orders when logged into backend
  useEffect(() => {
    if (!backendStatus.backendActive || !customerUser) {
      setRemoteMyOrders([]);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch('/api/orders/my', { credentials: 'same-origin' });
        if (r.ok) {
          const j = (await r.json()) as { ok?: boolean; orders?: Order[] };
          if (!cancelled && j.orders) setRemoteMyOrders(j.orders);
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [backendStatus.backendActive, customerUser]);

  // Load admin orders/messages/blocklist when admin logs into backend
  useEffect(() => {
    if (!backendStatus.backendActive || !adminToken) return;
    let cancelled = false;
    (async () => {
      try {
        const r = await fetch('/api/admin/bootstrap', { credentials: 'same-origin' });
        if (r.ok) {
          const j = (await r.json()) as {
            ok?: boolean;
            orders?: Order[];
            blockedPhones?: BlockedPhone[];
            contactMessages?: ContactMessage[];
          };
          if (!cancelled && j.ok) {
            setState((prev) => ({
              ...prev,
              orders: j.orders || prev.orders,
              blockedPhones: j.blockedPhones || prev.blockedPhones,
              contactMessages: j.contactMessages || prev.contactMessages,
            }));
          }
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [backendStatus.backendActive, adminToken]);

  // Apply live Theme CSS variables whenever theme changes in Admin
  useEffect(() => {
    const t = state.settings.theme;
    const root = document.documentElement;
    root.style.setProperty('--brand-bg', t.bgColor);
    root.style.setProperty('--brand-surface', t.surfaceColor);
    root.style.setProperty('--brand-ink', t.inkColor);
    root.style.setProperty('--brand-stone', t.stoneColor);
    root.style.setProperty('--brand-border', t.borderColor);
    root.style.setProperty('--brand-accent', t.accentColor);
  }, [state.settings.theme]);

  // Persist cart
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const syncCatalogToBackend = useCallback(
    async (next: CmsState) => {
      if (!backendStatus.backendActive || !backendStatus.dbConfigured || !adminToken) return;
      try {
        await fetch('/api/admin/cms', {
          method: 'PUT',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ catalog: next }),
        });
      } catch {
        // ignore
      }
    },
    [adminToken, backendStatus.backendActive, backendStatus.dbConfigured]
  );

  const updateState = useCallback(
    (updater: (prev: CmsState) => CmsState) => {
      setState((prev) => {
        const next = updater(prev);
        saveLocalCmsState(next);
        if (adminToken) {
          void syncSettingsToSupabase(next, adminToken);
          void syncCatalogToBackend(next);
        }
        return next;
      });
    },
    [adminToken, syncCatalogToBackend]
  );

  const resetToDemoSeed = useCallback(() => {
    saveLocalCmsState(INITIAL_CMS_STATE);
    setState(INITIAL_CMS_STATE);
    void syncCatalogToBackend(INITIAL_CMS_STATE);
    pushToast('CMS restored to default CHAIR ANGAN seed data.', 'info');
  }, [pushToast, syncCatalogToBackend]);

  const triggerGoogleSignIn = useCallback(
    (returnPath?: string) => {
      const target =
        returnPath && returnPath.startsWith('/')
          ? returnPath
          : window.location.pathname || '/';
      if (backendStatus.backendActive && backendStatus.googleOAuthConfigured) {
        window.location.href = `/api/auth/google?returnTo=${encodeURIComponent(target)}`;
        return;
      }
      setIsAuthModalOpen(true);
    },
    [backendStatus.backendActive, backendStatus.googleOAuthConfigured]
  );

  const signInWithGooglePreview = useCallback(
    (name: string, email: string) => {
      const profile: CustomerAccount = {
        id: `gprev-${email.toLowerCase()}`,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: customerUser?.phone || '',
        division: customerUser?.division || 'Dhaka',
        district: customerUser?.district || 'Dhaka',
        upazila: customerUser?.upazila || 'Jatrabari',
        address: customerUser?.address || '',
        role: 'customer',
        isGoogleVerified: true,
      };
      setCustomerUser(profile);
      try {
        window.localStorage.setItem(UI_PROFILE_CACHE_KEY, JSON.stringify(profile));
      } catch {
        // ignore
      }
      pushToast(`Signed in as ${profile.name}`, 'success');
    },
    [customerUser, pushToast]
  );

  const updateCustomerProfile = useCallback(
    async (patch: {
      name: string;
      phone: string;
      division: string;
      district: string;
      upazila: string;
      address: string;
    }) => {
      if (!customerUser) return;
      const updated: CustomerAccount = { ...customerUser, ...patch };
      setCustomerUser(updated);
      try {
        window.localStorage.setItem(UI_PROFILE_CACHE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      if ((backendStatus.backendActive && backendStatus.dbConfigured) || IS_HOSTED_PRODUCTION) {
        await fetch('/api/account/profile', {
          method: 'PUT',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(patch),
        });
      }
      pushToast('ঠিকানা সেভ করা হয়েছে', 'success');
    },
    [backendStatus.backendActive, backendStatus.dbConfigured, customerUser, pushToast]
  );

  const signOutCustomer = useCallback(async () => {
    setCustomerUser(null);
    setRemoteMyOrders([]);
    clearClientUiHintCookie();
    try {
      window.localStorage.removeItem(UI_PROFILE_CACHE_KEY);
    } catch {
      // ignore
    }
    if (backendStatus.backendActive) {
      try {
        await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
      } catch {
        // ignore
      }
    }
    pushToast('সাইন আউট সম্পন্ন হয়েছে', 'info');
  }, [backendStatus.backendActive, pushToast]);

  const setAdminSession = useCallback(
    (token: string | null) => {
      setAdminToken(token);
      if (token === null && backendStatus.backendActive) {
        void fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
      }
    },
    [backendStatus.backendActive]
  );

  const customerOrders = useMemo(() => {
    if (!customerUser) return [];
    if (backendStatus.backendActive && backendStatus.dbConfigured) {
      return remoteMyOrders;
    }
    const emailLower = customerUser.email.toLowerCase();
    return state.orders.filter(
      (o) =>
        (o.customerEmail && o.customerEmail.toLowerCase() === emailLower) ||
        o.customerUserId === customerUser.id
    );
  }, [backendStatus.backendActive, backendStatus.dbConfigured, customerUser, remoteMyOrders, state.orders]);

  const trackEvent = useCallback(
    (
      eventName: AnalyticsEventName,
      opts?: {
        pagePath?: string;
        productSlug?: string;
        valueBdt?: number;
        dwellSeconds?: number;
        scrollDepth?: number;
      }
    ): string => {
      const eventId = createEventUuid();
      const pagePath = opts?.pagePath ?? window.location.pathname;
      const referrerSource = detectReferrerSource();

      const entry: AnalyticsEvent = {
        id: `ae-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        eventId,
        eventName,
        pagePath,
        referrerSource,
        dwellSeconds: opts?.dwellSeconds ?? 0,
        scrollDepth: opts?.scrollDepth ?? 0,
        productSlug: opts?.productSlug,
        valueBdt: opts?.valueBdt,
        createdAt: new Date().toISOString(),
      };

      const win = window as unknown as Record<string, unknown>;
      if (typeof win.fbq === 'function') {
        (win.fbq as (...args: unknown[]) => void)(
          'track',
          eventName,
          { value: opts?.valueBdt || 0, currency: 'BDT' },
          { eventID: eventId }
        );
      }
      if (Array.isArray(win.dataLayer)) {
        (win.dataLayer as unknown[]).push({
          event: eventName,
          event_id: eventId,
          page_path: pagePath,
          value: opts?.valueBdt || 0,
          currency: 'BDT',
        });
      }

      // Purchase CAPI is sent server-side after order creation; never from browser.
      if (backendStatus.backendActive && eventName === 'InitiateCheckout') {
        void fetch('/api/events/capi', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            eventName,
            eventId,
            pageUrl: window.location.href,
            valueBdt: opts?.valueBdt || 0,
          }),
        });
      }

      setState((prev) => {
        const next: CmsState = {
          ...prev,
          analyticsEvents: [entry, ...prev.analyticsEvents].slice(0, 250),
        };
        saveLocalCmsState(next);
        return next;
      });

      return eventId;
    },
    [backendStatus.backendActive]
  );

  const cartTotals = useMemo(
    () => computeOrderTotals(cart, state.products, appliedCouponCode, state.coupons),
    [cart, state.products, appliedCouponCode, state.coupons]
  );

  const cartCount = useMemo(
    () => cartTotals.items.reduce((sum, item) => sum + item.quantity, 0),
    [cartTotals.items]
  );

  const addToCart = useCallback(
    (productId: string, variantId?: string, quantity = 1, openDrawer = true) => {
      const product = stateRef.current.products.find((p) => p.id === productId);
      if (!product) return;
      const safeQty = Math.max(1, Math.min(20, Math.floor(quantity)));
      const resolvedVariant =
        product.variants.find((v) => v.id === variantId) ?? product.variants[0];

      setCart((prev) => {
        const idx = prev.findIndex(
          (i) => i.productId === productId && (i.variantId || '') === (resolvedVariant?.id || '')
        );
        if (idx >= 0) {
          const copy = [...prev];
          copy[idx] = { ...copy[idx], quantity: Math.min(20, copy[idx].quantity + safeQty) };
          return copy;
        }
        return [
          ...prev,
          {
            productId,
            variantId: resolvedVariant?.id,
            variantName: resolvedVariant?.name,
            quantity: safeQty,
          },
        ];
      });

      trackEvent('AddToCart', {
        productSlug: product.slug,
        valueBdt: product.priceBdt * safeQty,
      });

      if (openDrawer) {
        setIsCartOpen(true);
      }
      pushToast(`Added "${product.name}" to cart`, 'success');
    },
    [pushToast, trackEvent]
  );

  const updateCartQty = useCallback(
    (productId: string, variantId: string | undefined, quantity: number) => {
      if (quantity <= 0) {
        setCart((prev) =>
          prev.filter(
            (i) => !(i.productId === productId && (i.variantId || '') === (variantId || ''))
          )
        );
        return;
      }
      setCart((prev) =>
        prev.map((i) =>
          i.productId === productId && (i.variantId || '') === (variantId || '')
            ? { ...i, quantity: Math.min(20, Math.floor(quantity)) }
            : i
        )
      );
    },
    []
  );

  const removeFromCart = useCallback((productId: string, variantId: string | undefined) => {
    setCart((prev) =>
      prev.filter(
        (i) => !(i.productId === productId && (i.variantId || '') === (variantId || ''))
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    setAppliedCouponCode('');
  }, []);

  const placeOrder = useCallback(
    async (input: PlaceOrderInput): Promise<{ ok: boolean; order?: Order; error?: string }> => {
      // Guest checkout allowed; Google sign-in is optional (autofill + My Orders).
      if ((backendStatus.backendActive && backendStatus.dbConfigured) || IS_HOSTED_PRODUCTION) {
        try {
          const res = await fetch('/api/orders', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...input,
              couponCode: appliedCouponCode,
              items: cart.map((c) => ({
                productId: c.productId,
                variantId: c.variantId,
                quantity: c.quantity,
              })),
            }),
          });
          const data = (await res.json()) as { ok?: boolean; order?: Order; error?: string };
          if (!res.ok || !data.ok || !data.order) {
            if (res.status === 401 && customerUser) {
              setCustomerUser(null);
              clearClientUiHintCookie();
              try {
                window.localStorage.removeItem(UI_PROFILE_CACHE_KEY);
              } catch {
                // ignore
              }
            }
            return { ok: false, error: data.error || 'অর্ডার সম্পন্ন করা যায়নি।' };
          }
          if (customerUser) {
          const updatedCustomer: CustomerAccount = {
            ...customerUser,
            name: input.customerName.trim(),
            phone: data.order.phone,
            division: input.division,
            district: input.district,
            upazila: input.upazila,
            address: input.address.trim(),
          };
          setCustomerUser(updatedCustomer);
          try {
            window.localStorage.setItem(UI_PROFILE_CACHE_KEY, JSON.stringify(updatedCustomer));
          } catch {
            // ignore
          }
          }
          setRemoteMyOrders((prev) => [data.order!, ...prev]);
          setState((prev) => ({ ...prev, orders: [data.order!, ...prev.orders] }));
          trackEvent('Purchase', {
            pagePath: `/order-success/${data.order.id}`,
            valueBdt: data.order.totalBdt,
          });
          clearCart();
          return { ok: true, order: data.order };
        } catch {
          return { ok: false, error: 'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি।' };
        }
      }

      const current = stateRef.current;
      const totals = computeOrderTotals(cart, current.products, appliedCouponCode, current.coupons);
      if (totals.items.length === 0) {
        return { ok: false, error: 'আপনার কার্ট খালি রয়েছে।' };
      }

      const lastTsRaw = window.localStorage.getItem(LAST_ORDER_TS_KEY);
      const lastTs = lastTsRaw ? Number(lastTsRaw) : null;
      const totalQuantity = totals.items.reduce((s, i) => s + i.quantity, 0);
      const deviceToken = getOrCreateDeviceToken();

      const risk = evaluateOrderRisk({
        phone: input.phone,
        address: input.address,
        customerName: input.customerName,
        honeypotValue: input.honeypot,
        totalQuantity,
        existingOrders: current.orders,
        blockedPhones: current.blockedPhones,
        deviceToken,
        lastSubmissionTimestampMs: Number.isFinite(lastTs) ? lastTs : null,
      });

      if (risk.blocked || !risk.normalizedPhone) {
        return { ok: false, error: risk.blockReason || 'Order validation failed.' };
      }

      const orderId = `CA-${String(Date.now()).slice(-6)}`;
      const nowIso = new Date().toISOString();

      const newOrder: Order = {
        id: orderId,
        customerUserId: customerUser?.id,
        customerEmail: customerUser?.email || '',
        customerName: input.customerName.trim(),
        phone: risk.normalizedPhone,
        division: input.division,
        district: input.district,
        upazila: input.upazila,
        address: input.address.trim(),
        note: input.note.trim(),
        items: totals.items,
        subtotalBdt: totals.subtotalBdt,
        discountBdt: totals.discountBdt,
        deliveryFeeBdt: 0, // Free delivery across all 64 districts
        totalBdt: Math.max(0, totals.subtotalBdt - totals.discountBdt),
        couponCode: totals.appliedCoupon?.code,
        paymentMethod: 'COD',
        status: 'Pending',
        riskLevel: risk.riskLevel,
        riskReasons: risk.reasons,
        deviceToken,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      window.localStorage.setItem(LAST_ORDER_TS_KEY, String(Date.now()));

      // Update saved customer delivery profile locally (signed-in only)
      if (customerUser) {
      const updatedCustomer: CustomerAccount = {
        ...customerUser,
        name: input.customerName.trim(),
        phone: risk.normalizedPhone,
        division: input.division,
        district: input.district,
        upazila: input.upazila,
        address: input.address.trim(),
      };
      setCustomerUser(updatedCustomer);
      try {
        window.localStorage.setItem(UI_PROFILE_CACHE_KEY, JSON.stringify(updatedCustomer));
      } catch {
        // ignore
      }
      }

      updateState((prev) => ({
        ...prev,
        orders: [newOrder, ...prev.orders],
        coupons: totals.appliedCoupon
          ? prev.coupons.map((c) =>
              c.id === totals.appliedCoupon!.id ? { ...c, usedCount: c.usedCount + 1 } : c
            )
          : prev.coupons,
      }));

      trackEvent('Purchase', {
        pagePath: `/order-success/${orderId}`,
        valueBdt: newOrder.totalBdt,
      });

      clearCart();
      return { ok: true, order: newOrder };
    },
    [
      appliedCouponCode,
      backendStatus.backendActive,
      backendStatus.dbConfigured,
      cart,
      clearCart,
      customerUser,
      trackEvent,
      updateState,
    ]
  );

  const submitContactMessage = useCallback(
    (msg: { name: string; phone: string; email: string; message: string }) => {
      if ((backendStatus.backendActive && backendStatus.dbConfigured) || IS_HOSTED_PRODUCTION) {
        void fetch('/api/contact', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(msg),
        });
      }
      const entry: ContactMessage = {
        id: `msg-${Date.now()}`,
        name: msg.name.trim(),
        phone: msg.phone.trim(),
        email: msg.email.trim(),
        message: msg.message.trim(),
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      updateState((prev) => ({
        ...prev,
        contactMessages: [entry, ...prev.contactMessages],
      }));
      pushToast('আপনার বার্তাটি সফলভাবে পাঠানো হয়েছে। শীঘ্রই যোগাযোগ করা হবে।', 'success');
    },
    [backendStatus.backendActive, backendStatus.dbConfigured, pushToast, updateState]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) => {
      if (backendStatus.backendActive && backendStatus.dbConfigured && adminToken) {
        void fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status }),
        });
      }
      updateState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, status, updatedAt: new Date().toISOString() } : o
        ),
      }));
      pushToast(`Order ${orderId} marked as ${status}`, 'success');
    },
    [adminToken, backendStatus.backendActive, backendStatus.dbConfigured, pushToast, updateState]
  );

  const editOrder = useCallback(
    async (orderId: string, patch: Parameters<CmsContextValue['editOrder']>[1]) => {
      if (backendStatus.backendActive && backendStatus.dbConfigured && adminToken) {
        try {
          const r = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
            method: 'PATCH', credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch),
          });
          const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string; items?: Order['items']; subtotalBdt?: number; discountBdt?: number; totalBdt?: number } | null;
          if (!r.ok || !j?.ok) { pushToast(j?.error || 'Order update failed.', 'error'); return false; }
          updateState((prev) => ({ ...prev, orders: prev.orders.map((o) => o.id === orderId
            ? { ...o, ...patch, items: j.items || o.items, subtotalBdt: j.subtotalBdt ?? o.subtotalBdt,
                discountBdt: j.discountBdt ?? o.discountBdt, totalBdt: j.totalBdt ?? o.totalBdt,
                updatedAt: new Date().toISOString() } : o) }));
          pushToast(`Order ${orderId} updated`, 'success');
          return true;
        } catch { pushToast('Order update failed.', 'error'); return false; }
      }
      updateState((prev) => ({ ...prev, orders: prev.orders.map((o) => o.id === orderId
        ? { ...o, ...patch, items: o.items.map((it) => { const p = patch.items.find((x) => x.productId === it.productId);
            const q = p ? p.quantity : it.quantity; return { ...it, quantity: q, lineTotalBdt: it.unitPriceBdt * q }; }),
            updatedAt: new Date().toISOString() } : o) }));
      pushToast(`Order ${orderId} updated`, 'success');
      return true;
    },
    [adminToken, backendStatus.backendActive, backendStatus.dbConfigured, pushToast, updateState]
  );

  const bulkDeleteOrders = useCallback(
    async (ids: string[]) => {
      const unique = [...new Set(ids)].slice(0, 100);
      if (unique.length === 0) return false;
      const removed = stateRef.current.orders.filter((o) => unique.includes(o.id));
      setState((prev) => ({ ...prev, orders: prev.orders.filter((o) => !unique.includes(o.id)) }));
      scheduleUndoDelete(
        unique.length === 1 ? `Order ${unique[0]} deleted` : `${unique.length}টি order deleted`,
        () => setState((prev) => ({ ...prev, orders: [...removed.filter((r) => !prev.orders.some((o) => o.id === r.id)), ...prev.orders] })),
        (flush) => {
          if (backendStatus.backendActive && backendStatus.dbConfigured && adminToken) {
            void fetch('/api/admin/orders/bulk-delete', {
              method: 'POST', credentials: 'same-origin', keepalive: Boolean(flush),
              headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: unique }),
            }).then(async (r) => {
              const j = (await r.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
              if (!r.ok || !j?.ok) {
                setState((prev) => ({ ...prev, orders: [...removed.filter((x) => !prev.orders.some((o) => o.id === x.id)), ...prev.orders] }));
                pushToast(j?.error || 'Order delete failed — ফেরত আনা হয়েছে।', 'error');
              }
            }).catch(() => { if (!flush) pushToast('Order delete failed.', 'error'); });
          }
        }
      );
      return true;
    },
    [adminToken, backendStatus.backendActive, backendStatus.dbConfigured, pushToast, scheduleUndoDelete]
  );

  const deleteOrder = useCallback((orderId: string) => bulkDeleteOrders([orderId]), [bulkDeleteOrders]);

  const assignCourier = useCallback(
    (orderId: string, partner: CourierPartner, trackingId: string) => {
      if (backendStatus.backendActive && backendStatus.dbConfigured && adminToken) {
        void fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/book-courier`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ partner, manualTrackingId: trackingId.trim() }),
        });
      }
      updateState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                courierPartner: partner,
                courierTrackingId: trackingId.trim(),
                status: o.status === 'Pending' || o.status === 'Confirmed' ? 'Shipped' : o.status,
                updatedAt: new Date().toISOString(),
              }
            : o
        ),
      }));
      pushToast(`Courier ${partner} (${trackingId}) assigned to ${orderId}`, 'success');
    },
    [adminToken, backendStatus.backendActive, backendStatus.dbConfigured, pushToast, updateState]
  );

  const blockPhoneNumber = useCallback(
    (phone: string, reason: string) => {
      if (backendStatus.backendActive && backendStatus.dbConfigured && adminToken) {
        void fetch('/api/admin/blocked-phones', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone, reason: reason || 'Blocked from Admin' }),
        });
      }
      updateState((prev) => {
        if (prev.blockedPhones.some((b) => b.phone === phone)) return prev;
        const entry: BlockedPhone = {
          id: `blk-${Date.now()}`,
          phone,
          reason: reason || 'Blocked from Orders Radar',
          createdAt: new Date().toISOString(),
        };
        return { ...prev, blockedPhones: [entry, ...prev.blockedPhones] };
      });
      pushToast(`Phone ${phone} added to Blocklist`, 'info');
    },
    [adminToken, backendStatus.backendActive, backendStatus.dbConfigured, pushToast, updateState]
  );

  // Hide now (no catalog sync), commit via updateState after undo window.
  const undoableCmsDelete = useCallback(
    <K extends 'products' | 'coupons' | 'mediaLibrary' | 'contactMessages' | 'categories' | 'customPages'>(
      key: K, ids: string[], label: string, afterCommit?: (flush?: boolean) => void
    ) => {
      const removed = (stateRef.current[key] as Array<{ id: string }>).filter((x) => ids.includes(x.id));
      if (removed.length === 0) return;
      setState((prev) => ({ ...prev, [key]: (prev[key] as Array<{ id: string }>).filter((x) => !ids.includes(x.id)) }));
      scheduleUndoDelete(label,
        () => setState((prev) => ({ ...prev, [key]: [...removed.filter((r) => !(prev[key] as Array<{ id: string }>).some((x) => x.id === r.id)), ...(prev[key] as Array<{ id: string }>)] })),
        (flush) => {
          updateState((prev) => ({ ...prev, [key]: (prev[key] as Array<{ id: string }>).filter((x) => !ids.includes(x.id)) }));
          afterCommit?.(flush);
        });
    },
    [scheduleUndoDelete, updateState]
  );

  const bulkUnblockPhones = useCallback(
    (ids: string[]) => {
      const removed = stateRef.current.blockedPhones.filter((b) => ids.includes(b.id));
      if (removed.length === 0) return;
      setState((prev) => ({ ...prev, blockedPhones: prev.blockedPhones.filter((b) => !ids.includes(b.id)) }));
      scheduleUndoDelete(
        ids.length === 1 ? 'Phone removed from Blocklist' : `${ids.length}টি নম্বর unblock করা হয়েছে`,
        () => setState((prev) => ({ ...prev, blockedPhones: [...removed, ...prev.blockedPhones] })),
        (flush) => {
          if (backendStatus.backendActive && backendStatus.dbConfigured && adminToken) {
            ids.forEach((id) => void fetch(`/api/admin/blocked-phones/${encodeURIComponent(id)}`,
              { method: 'DELETE', credentials: 'same-origin', keepalive: Boolean(flush) }));
          }
        });
    },
    [adminToken, backendStatus.backendActive, backendStatus.dbConfigured, scheduleUndoDelete]
  );

  const unblockPhoneNumber = useCallback((id: string) => bulkUnblockPhones([id]), [bulkUnblockPhones]);

  const bulkDeleteContactMessages = useCallback(
    (ids: string[]) => undoableCmsDelete('contactMessages', ids,
      ids.length === 1 ? 'Message deleted' : `${ids.length}টি message deleted`,
      (flush) => {
        if (backendStatus.backendActive && backendStatus.dbConfigured && adminToken) {
          ids.forEach((id) => void fetch(`/api/admin/messages/${encodeURIComponent(id)}`,
            { method: 'DELETE', credentials: 'same-origin', keepalive: Boolean(flush) }));
        }
      }),
    [adminToken, backendStatus.backendActive, backendStatus.dbConfigured, undoableCmsDelete]
  );

  const deleteContactMessage = useCallback((id: string) => bulkDeleteContactMessages([id]), [bulkDeleteContactMessages]);

  const saveProduct = useCallback(
    (product: Product) => {
      updateState((prev) => {
        const exists = prev.products.some((p) => p.id === product.id);
        return {
          ...prev,
          products: exists
            ? prev.products.map((p) => (p.id === product.id ? product : p))
            : [product, ...prev.products],
        };
      });
      pushToast(`Saved product "${product.name}"`, 'success');
    },
    [pushToast, updateState]
  );

  const bulkDeleteProducts = useCallback(
    (ids: string[]) => undoableCmsDelete('products', ids, ids.length === 1 ? 'Product deleted' : `${ids.length}টি product deleted`),
    [undoableCmsDelete]
  );

  const deleteProduct = useCallback((id: string) => bulkDeleteProducts([id]), [bulkDeleteProducts]);

  const saveCategory = useCallback(
    (category: Category) => {
      updateState((prev) => {
        const exists = prev.categories.some((c) => c.id === category.id);
        return {
          ...prev,
          categories: exists
            ? prev.categories.map((c) => (c.id === category.id ? category : c))
            : [...prev.categories, category],
        };
      });
      pushToast(`Saved category "${category.name}"`, 'success');
    },
    [pushToast, updateState]
  );

  const deleteCategory = useCallback((id: string) => undoableCmsDelete('categories', [id], 'Category deleted'), [undoableCmsDelete]);

  const saveCoupon = useCallback(
    (coupon: Coupon) => {
      updateState((prev) => {
        const exists = prev.coupons.some((c) => c.id === coupon.id);
        return {
          ...prev,
          coupons: exists
            ? prev.coupons.map((c) => (c.id === coupon.id ? coupon : c))
            : [coupon, ...prev.coupons],
        };
      });
      pushToast(`Saved coupon ${coupon.code}`, 'success');
    },
    [pushToast, updateState]
  );

  const bulkDeleteCoupons = useCallback(
    (ids: string[]) => undoableCmsDelete('coupons', ids, ids.length === 1 ? 'Coupon deleted' : `${ids.length}টি coupon deleted`),
    [undoableCmsDelete]
  );

  const deleteCoupon = useCallback((id: string) => bulkDeleteCoupons([id]), [bulkDeleteCoupons]);

  const saveCustomPage = useCallback(
    (page: CustomPage) => {
      updateState((prev) => {
        const exists = prev.customPages.some((p) => p.id === page.id);
        return {
          ...prev,
          customPages: exists
            ? prev.customPages.map((p) => (p.id === page.id ? page : p))
            : [page, ...prev.customPages],
        };
      });
      pushToast(`Saved page "/p/${page.slug}"`, 'success');
    },
    [pushToast, updateState]
  );

  const deleteCustomPage = useCallback((id: string) => undoableCmsDelete('customPages', [id], 'Custom page deleted'), [undoableCmsDelete]);

  const addMediaItem = useCallback(
    (item: MediaItem) => {
      updateState((prev) => ({
        ...prev,
        mediaLibrary: [item, ...prev.mediaLibrary],
      }));
      pushToast(`Added "${item.name}" to Media Library`, 'success');
    },
    [pushToast, updateState]
  );

  const bulkDeleteMediaItems = useCallback(
    (ids: string[]) => undoableCmsDelete('mediaLibrary', ids, ids.length === 1 ? 'Media item deleted' : `${ids.length}টি media item deleted`),
    [undoableCmsDelete]
  );

  const deleteMediaItem = useCallback((id: string) => bulkDeleteMediaItems([id]), [bulkDeleteMediaItems]);

  const markMessageRead = useCallback(
    (id: string) => {
      if (backendStatus.backendActive && backendStatus.dbConfigured && adminToken) {
        void fetch(`/api/admin/messages/${encodeURIComponent(id)}/read`, {
          method: 'PATCH',
          credentials: 'same-origin',
        });
      }
      updateState((prev) => ({
        ...prev,
        contactMessages: prev.contactMessages.map((m) =>
          m.id === id ? { ...m, isRead: true } : m
        ),
      }));
    },
    [adminToken, backendStatus.backendActive, backendStatus.dbConfigured, updateState]
  );

  const value: CmsContextValue = {
    state,
    updateState,
    resetToDemoSeed,
    backendStatus,
    customerUser,
    customerOrders,
    isAuthModalOpen,
    setIsAuthModalOpen,
    triggerGoogleSignIn,
    signInWithGooglePreview,
    updateCustomerProfile,
    signOutCustomer,
    cart,
    isCartOpen,
    setIsCartOpen,
    appliedCouponCode,
    setAppliedCouponCode,
    cartTotals,
    cartCount,
    addToCart,
    updateCartQty,
    removeFromCart,
    clearCart,
    quickViewProduct,
    setQuickViewProduct,
    placeOrder,
    submitContactMessage,
    updateOrderStatus,
    editOrder,
    deleteOrder,
    bulkDeleteOrders,
    bulkDeleteProducts,
    bulkDeleteCoupons,
    bulkDeleteMediaItems,
    bulkDeleteContactMessages,
    bulkUnblockPhones,
    assignCourier,
    blockPhoneNumber,
    unblockPhoneNumber,
    deleteContactMessage,
    saveProduct,
    deleteProduct,
    saveCategory,
    deleteCategory,
    saveCoupon,
    deleteCoupon,
    saveCustomPage,
    deleteCustomPage,
    addMediaItem,
    deleteMediaItem,
    markMessageRead,
    adminJumpTarget,
    setAdminJumpTarget,
    trackEvent,
    adminToken,
    isAdminAuthenticated: Boolean(adminToken),
    setAdminSession,
    toasts,
    pushToast,
    dismissToast,
  };

  return <CmsContext.Provider value={value}>{children}</CmsContext.Provider>;
}

export function useCms() {
  const ctx = useContext(CmsContext);
  if (!ctx) throw new Error('useCms must be used within CmsProvider');
  return ctx;
}
