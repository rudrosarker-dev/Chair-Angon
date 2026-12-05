import type { CartItem, Category, Coupon, Order, OrderItemSnapshot, Product } from '../types/cms';
import { stripHtmlToText } from './security';

export function formatBDT(amount: number): string {
  const safe = Math.max(0, Math.round(Number.isFinite(amount) ? amount : 0));
  return `৳${safe.toLocaleString('en-IN')}`;
}

export interface AuthoritativeTotalsResult {
  items: OrderItemSnapshot[];
  subtotalBdt: number;
  discountBdt: number;
  deliveryFeeBdt: number;
  totalBdt: number;
  appliedCoupon?: Coupon;
  couponError?: string;
}

/**
 * Authoritative cart pricing & coupon validation.
 * Always resolves prices directly from the catalog, rejects invalid/negative quantities,
 * and validates coupon active state, expiry date, usage count, and min order threshold.
 */
export function computeOrderTotals(
  cartItems: CartItem[],
  catalogProducts: Product[],
  couponCodeInput?: string,
  coupons: Coupon[] = [],
  nowMs: number = Date.now()
): AuthoritativeTotalsResult {
  const productMap = new Map(catalogProducts.map((p) => [p.id, p]));
  const items: OrderItemSnapshot[] = [];

  // Merge duplicate lines (same product + variant) BEFORE the stock cap, so
  // splitting one product across many lines cannot bypass the cap. This runs
  // server-side too (Express + Cloudflare both call computeOrderTotals).
  const merged = new Map<string, CartItem>();
  for (const item of cartItems) {
    const key = `${item.productId}::${item.variantId || ''}`;
    const prev = merged.get(key);
    if (prev) prev.quantity = (Number(prev.quantity) || 0) + (Number(item.quantity) || 0);
    else merged.set(key, { ...item });
  }

  const usedByProduct = new Map<string, number>();
  for (const item of merged.values()) {
    const product = productMap.get(item.productId);
    if (!product || product.status !== 'active') continue;

    // Enforce positive integer quantity capped at available stock (or 20 max
    // per order), cumulatively across variants of the same product.
    const rawQty = Math.floor(Number(item.quantity));
    if (!Number.isFinite(rawQty) || rawQty <= 0) continue;
    const cap = Math.min(product.stockQty || 1, 20);
    const alreadyUsed = usedByProduct.get(product.id) || 0;
    const quantity = Math.min(rawQty, cap - alreadyUsed);
    if (quantity <= 0) continue;
    usedByProduct.set(product.id, alreadyUsed + quantity);

    const variant = item.variantId
      ? product.variants.find((v) => v.id === item.variantId)
      : product.variants[0];

    const unitPriceBdt = Math.max(1, Math.round(product.priceBdt));
    items.push({
      productId: product.id,
      sku: product.sku,
      name: product.name,
      variantName: variant?.name ?? item.variantName,
      unitPriceBdt,
      quantity,
      lineTotalBdt: unitPriceBdt * quantity,
      imageUrl: product.images[0] || '',
    });
  }

  const subtotalBdt = items.reduce((sum, line) => sum + line.lineTotalBdt, 0);
  let discountBdt = 0;
  let appliedCoupon: Coupon | undefined;
  let couponError: string | undefined;

  const trimmedCode = (couponCodeInput || '').trim().toUpperCase();
  if (trimmedCode) {
    const coupon = coupons.find((c) => c.code.trim().toUpperCase() === trimmedCode);
    if (!coupon) {
      couponError = 'Invalid coupon code.';
    } else if (!coupon.isActive) {
      couponError = 'This coupon is currently paused.';
    } else if (new Date(coupon.expiresAt).getTime() < nowMs) {
      couponError = 'This coupon has expired.';
    } else if (coupon.usedCount >= coupon.maxUses) {
      couponError = 'This coupon has reached its maximum usage limit.';
    } else if (subtotalBdt < coupon.minOrderBdt) {
      couponError = `Minimum order of ${formatBDT(coupon.minOrderBdt)} required for ${coupon.code}.`;
    } else {
      const rawDiscount =
        coupon.discountType === 'percentage'
          ? Math.round((subtotalBdt * Math.min(100, Math.max(0, coupon.discountValue))) / 100)
          : Math.round(Math.max(0, coupon.discountValue));
      discountBdt = Math.min(subtotalBdt, rawDiscount);
      appliedCoupon = coupon;
    }
  }

  // Free Home Delivery Nationwide across Bangladesh
  const deliveryFeeBdt = 0;
  const totalBdt = Math.max(0, subtotalBdt - discountBdt + deliveryFeeBdt);

  return {
    items,
    subtotalBdt,
    discountBdt,
    deliveryFeeBdt,
    totalBdt,
    appliedCoupon,
    couponError,
  };
}

function sanitizeCsvCell(value: string | number | undefined): string {
  const str = String(value ?? '').replace(/\r?\n/g, ' ');
  // Neutralize spreadsheet formula injection
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (safe.includes(',') || safe.includes('"')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function generateOrdersCsv(orders: Order[]): string {
  const headers = [
    'Order ID',
    'Date',
    'Customer Name',
    'Phone',
    'Division',
    'District',
    'Upazila',
    'Address',
    'Items',
    'COD Total (BDT)',
    'Status',
    'Risk Level',
    'Courier',
    'Tracking ID',
  ];

  const rows = orders.map((order) => [
    order.id,
    new Date(order.createdAt).toLocaleDateString('en-GB'),
    order.customerName,
    order.phone,
    order.division,
    order.district,
    order.upazila,
    order.address,
    order.items.map((i) => `${i.name} x${i.quantity}`).join(' | '),
    order.totalBdt,
    order.status,
    order.riskLevel,
    order.courierPartner || '',
    order.courierTrackingId || '',
  ]);

  return [headers, ...rows].map((row) => row.map(sanitizeCsvCell).join(',')).join('\n');
}

export function generateMerchantFeedXml(
  products: Product[],
  categories: Category[],
  siteUrl = 'https://chairangan.com'
): string {
  const catMap = new Map(categories.map((c) => [c.slug, c.name]));
  const escapeXml = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const itemsXml = products
    .filter((p) => p.status === 'active')
    .map((p) => {
      const desc = stripHtmlToText(p.descriptionHtml) || p.name;
      return `    <item>
      <g:id>${escapeXml(p.sku)}</g:id>
      <g:title>${escapeXml(p.name)}</g:title>
      <g:description>${escapeXml(desc)}</g:description>
      <g:link>${escapeXml(`${siteUrl}/product/${p.slug}`)}</g:link>
      <g:image_link>${escapeXml(p.images[0] || '')}</g:image_link>
      <g:availability>${p.stockQty > 0 ? 'in_stock' : 'out_of_stock'}</g:availability>
      <g:price>${p.priceBdt} BDT</g:price>
      <g:brand>CHAIR ANGAN</g:brand>
      <g:product_type>${escapeXml(catMap.get(p.categorySlug) || p.categorySlug)}</g:product_type>
      <g:shipping>
        <g:country>BD</g:country>
        <g:price>0 BDT</g:price>
      </g:shipping>
    </item>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>CHAIR ANGAN Product Catalog</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>CHAIR ANGAN Furniture &amp; Home Seating — Free Nationwide Delivery Bangladesh</description>
${itemsXml}
  </channel>
</rss>`;
}

export function generateMerchantFeedJson(
  products: Product[],
  categories: Category[],
  siteUrl = 'https://chairangan.com'
): string {
  const catMap = new Map(categories.map((c) => [c.slug, c.name]));
  const payload = products
    .filter((p) => p.status === 'active')
    .map((p) => ({
      id: p.sku,
      title: p.name,
      description: stripHtmlToText(p.descriptionHtml),
      link: `${siteUrl}/product/${p.slug}`,
      image_link: p.images[0] || '',
      availability: p.stockQty > 0 ? 'in_stock' : 'out_of_stock',
      price: `${p.priceBdt} BDT`,
      brand: 'CHAIR ANGAN',
      category: catMap.get(p.categorySlug) || p.categorySlug,
      shipping_bdt: 0,
    }));
  return JSON.stringify(payload, null, 2);
}
