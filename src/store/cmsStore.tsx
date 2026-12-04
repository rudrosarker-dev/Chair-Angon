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

export interface ToastItem {
  id: string;
  message: string;
  tone: 'success' | 'error' | 'info';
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
  placeOrder: (input: PlaceOrderInput) => { ok: boolean; order?: Order; error?: string };
  submitContactMessage: (msg: { name: string; phone: string; email: string; message: string }) => void;

  // Admin Helpers
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  assignCourier: (orderId: string, partner: CourierPartner, trackingId: string) => void;
  blockPhoneNumber: (phone: string, reason: string) => void;
  unblockPhoneNumber: (id: string) => void;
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

  // Analytics & Tracking Engine
  trackEvent: (
    eventName: AnalyticsEventName,
    opts?: { pagePath?: string; productSlug?: string; valueBdt?: number; dwellSeconds?: number; scrollDepth?: number }
  ) => string;

  // Admin Session (kept in React memory, never sensitive tokens in localStorage)
  adminToken: string | null;
  isAdminAuthenticated: boolean;
  setAdminSession: (token: string | null) => void;

  // Toasts
  toasts: ToastItem[];
  pushToast: (message: string, tone?: 'success' | 'error' | 'info') => void;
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
  if (combined.includes('facebook') || combined.includes('fbclid') || combined.includes('fb')) return 'Facebook Ads';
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
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const stateRef = useRef(state);
  stateRef.current = state;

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

  const pushToast = useCallback((message: string, tone: 'success' | 'error' | 'info' = 'success') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const updateState = useCallback(
    (updater: (prev: CmsState) => CmsState) => {
      setState((prev) => {
        const next = updater(prev);
        saveLocalCmsState(next);
        if (adminToken) {
          void syncSettingsToSupabase(next, adminToken);
        }
        return next;
      });
    },
    [adminToken]
  );

  const resetToDemoSeed = useCallback(() => {
    saveLocalCmsState(INITIAL_CMS_STATE);
    setState(INITIAL_CMS_STATE);
    pushToast('CMS restored to default CHAIR ANGAN seed data.', 'info');
  }, [pushToast]);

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

      // Dispatch to optional browser Meta Pixel / GA4 / GTM dataLayer if installed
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
    []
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
    (input: PlaceOrderInput): { ok: boolean; order?: Order; error?: string } => {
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
        deliveryFeeBdt: totals.deliveryFeeBdt,
        totalBdt: totals.totalBdt,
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
    [appliedCouponCode, cart, clearCart, trackEvent, updateState]
  );

  const submitContactMessage = useCallback(
    (msg: { name: string; phone: string; email: string; message: string }) => {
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
    [pushToast, updateState]
  );

  const updateOrderStatus = useCallback(
    (orderId: string, status: OrderStatus) => {
      updateState((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId ? { ...o, status, updatedAt: new Date().toISOString() } : o
        ),
      }));
      pushToast(`Order ${orderId} marked as ${status}`, 'success');
    },
    [pushToast, updateState]
  );

  const assignCourier = useCallback(
    (orderId: string, partner: CourierPartner, trackingId: string) => {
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
    [pushToast, updateState]
  );

  const blockPhoneNumber = useCallback(
    (phone: string, reason: string) => {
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
    [pushToast, updateState]
  );

  const unblockPhoneNumber = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        blockedPhones: prev.blockedPhones.filter((b) => b.id !== id),
      }));
      pushToast('Phone number removed from Blocklist', 'success');
    },
    [pushToast, updateState]
  );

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

  const deleteProduct = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        products: prev.products.filter((p) => p.id !== id),
      }));
      pushToast('Product deleted', 'info');
    },
    [pushToast, updateState]
  );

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

  const deleteCategory = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        categories: prev.categories.filter((c) => c.id !== id),
      }));
      pushToast('Category deleted', 'info');
    },
    [pushToast, updateState]
  );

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

  const deleteCoupon = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        coupons: prev.coupons.filter((c) => c.id !== id),
      }));
      pushToast('Coupon deleted', 'info');
    },
    [pushToast, updateState]
  );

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

  const deleteCustomPage = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        customPages: prev.customPages.filter((p) => p.id !== id),
      }));
      pushToast('Custom page deleted', 'info');
    },
    [pushToast, updateState]
  );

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

  const deleteMediaItem = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        mediaLibrary: prev.mediaLibrary.filter((m) => m.id !== id),
      }));
      pushToast('Media item deleted', 'info');
    },
    [pushToast, updateState]
  );

  const markMessageRead = useCallback(
    (id: string) => {
      updateState((prev) => ({
        ...prev,
        contactMessages: prev.contactMessages.map((m) =>
          m.id === id ? { ...m, isRead: true } : m
        ),
      }));
    },
    [updateState]
  );

  const value: CmsContextValue = {
    state,
    updateState,
    resetToDemoSeed,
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
    assignCourier,
    blockPhoneNumber,
    unblockPhoneNumber,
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
    trackEvent,
    adminToken,
    isAdminAuthenticated: Boolean(adminToken),
    setAdminSession: setAdminToken,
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
