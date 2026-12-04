import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeRichHtml,
  sanitizeUrl,
  serializeJsonLd,
  validateImageUpload,
} from './security';
import { computeOrderTotals, formatBDT, generateOrdersCsv } from './commerce';
import { computeCourierFraudRatio, evaluateOrderRisk, normalizeBdPhone } from './antifraud';
import { generatePrintableInvoiceHtml } from './invoice';
import { getLockoutStatus, recordFailedLogin, resetLoginLockout } from './auth';
import {
  sanitizePublicMarketingConfig,
  verifyAdminAuthPayload,
} from './supabaseAdapter';
import { INITIAL_CMS_STATE } from '../data/seedData';
import type { Coupon, Order, Product } from '../types/cms';

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: 'p1',
    sku: 'CA-BC-101',
    slug: 'dhaka-executive-boss-chair',
    name: 'Dhaka Executive Boss Chair',
    categorySlug: 'boss-chair',
    priceBdt: 18500,
    stockQty: 12,
    status: 'active',
    isBestSeller: true,
    isNewArrival: false,
    isTrending: true,
    images: ['https://images.unsplash.com/photo-1580480055273-228ff5388ef8'],
    variants: [{ id: 'v1', name: 'Matte Black', swatchHex: '#1C1C1C', stockQty: 12 }],
    specs: {
      dimensions: '122 × 68 × 65 cm',
      material: 'PU Leatherette & Steel',
      weightCapacity: '150 kg',
      baseType: 'Heavy-Duty Chrome 5-Star',
      assembly: 'Pre-assembled',
    },
    descriptionHtml: '<p>Ergonomic executive boss chair.</p>',
    warrantyText: '3 Years Warranty',
    rating: 4.9,
    reviewCount: 42,
  },
];

const SAMPLE_COUPONS: Coupon[] = [
  {
    id: 'c1',
    code: 'ANGAN500',
    discountType: 'fixed',
    discountValue: 500,
    minOrderBdt: 5000,
    maxUses: 100,
    usedCount: 10,
    expiresAt: '2030-12-31T23:59:59Z',
    isActive: true,
  },
  {
    id: 'c2',
    code: 'EXPIRED10',
    discountType: 'percentage',
    discountValue: 10,
    minOrderBdt: 0,
    maxUses: 50,
    usedCount: 0,
    expiresAt: '2020-01-01T00:00:00Z',
    isActive: true,
  },
];

test('sanitizeRichHtml strips script, iframe, svg, javascript: URLs, and on* handlers', () => {
  const dirty =
    '<p style="color: #1C1C1C; background: url(evil.png)" onclick="alert(1)">Hello <b>World</b><script>alert("xss")</script><iframe src="https://evil.com"></iframe><svg onload="alert(1)"></svg><a href="javascript:alert(1)">Bad</a><a href="https://chairangan.com">Good</a></p>';
  const clean = sanitizeRichHtml(dirty);
  assert.ok(clean.includes('<b>World</b>'));
  assert.ok(!clean.includes('<script'));
  assert.ok(!clean.includes('<iframe'));
  assert.ok(!clean.includes('<svg'));
  assert.ok(!clean.includes('onclick'));
  assert.ok(!clean.includes('javascript:'));
  assert.ok(!clean.includes('url(evil.png)'));
  assert.ok(clean.includes('color: #1C1C1C'));
  assert.ok(clean.includes('href="https://chairangan.com"'));
});

test('sanitizeUrl blocks dangerous schemes and permits safe routes', () => {
  assert.equal(sanitizeUrl('javascript:alert(1)'), '#');
  assert.equal(sanitizeUrl('data:text/html,<script>alert(1)</script>'), '#');
  assert.equal(sanitizeUrl('/shop'), '/shop');
  assert.equal(sanitizeUrl('https://chairangan.com'), 'https://chairangan.com');
  assert.equal(sanitizeUrl('tel:+8801910048182'), 'tel:+8801910048182');
});

test('serializeJsonLd escapes < to prevent script tag breakout', () => {
  const json = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
  assert.ok(!json.includes('</script>'));
  assert.ok(json.includes('\\u003c/script\\u003e'));
});

test('validateImageUpload blocks SVG uploads and enforces 5MB limit', () => {
  assert.equal(
    validateImageUpload({ name: 'evil.svg', type: 'image/svg+xml', size: 1024 }).ok,
    false
  );
  assert.equal(
    validateImageUpload({ name: 'disguised.svg', type: 'image/png', size: 1024 }).ok,
    false
  );
  assert.equal(
    validateImageUpload({ name: 'huge.webp', type: 'image/webp', size: 6 * 1024 * 1024 }).ok,
    false
  );
  assert.equal(
    validateImageUpload({ name: 'sofa.webp', type: 'image/webp', size: 500_000 }).ok,
    true
  );
});

test('computeOrderTotals enforces authoritative pricing, ignores negative qty, and validates coupons', () => {
  const valid = computeOrderTotals(
    [
      { productId: 'p1', quantity: 2 },
      { productId: 'p1', quantity: -5 },
    ],
    SAMPLE_PRODUCTS,
    'angan500',
    SAMPLE_COUPONS,
    new Date('2026-06-01T00:00:00Z').getTime()
  );
  assert.equal(valid.subtotalBdt, 37000);
  assert.equal(valid.discountBdt, 500);
  assert.equal(valid.deliveryFeeBdt, 0);
  assert.equal(valid.totalBdt, 36500);
  assert.equal(valid.appliedCoupon?.code, 'ANGAN500');

  const expired = computeOrderTotals(
    [{ productId: 'p1', quantity: 1 }],
    SAMPLE_PRODUCTS,
    'EXPIRED10',
    SAMPLE_COUPONS,
    new Date('2026-06-01T00:00:00Z').getTime()
  );
  assert.equal(expired.discountBdt, 0);
  assert.ok(expired.couponError?.includes('expired'));
  assert.equal(formatBDT(18500), '৳18,500');
});

test('normalizeBdPhone and evaluateOrderRisk enforce anti-fraud rules', () => {
  assert.equal(normalizeBdPhone('+880 1910-048182'), '01910048182');
  assert.equal(normalizeBdPhone('01712345678'), '01712345678');
  assert.equal(normalizeBdPhone('01112345678'), null);

  const now = new Date('2026-12-03T12:00:00Z').getTime();
  const prevOrder: Order = {
    id: 'CA-1001',
    customerName: 'Test Buyer',
    phone: '01712345678',
    division: 'Dhaka',
    district: 'Dhaka',
    upazila: 'Jatrabari',
    address: 'House 12, North Jatrabari, Dhaka',
    note: '',
    items: [],
    subtotalBdt: 18500,
    discountBdt: 0,
    deliveryFeeBdt: 0,
    totalBdt: 18500,
    paymentMethod: 'COD',
    status: 'Returned',
    riskLevel: 'Low',
    riskReasons: [],
    createdAt: new Date(now - 3 * 60 * 1000).toISOString(),
    updatedAt: new Date(now - 3 * 60 * 1000).toISOString(),
  };

  // Honeypot triggered -> blocked
  const botCheck = evaluateOrderRisk({
    phone: '01712345678',
    address: 'North Jatrabari, Dhaka 1204',
    customerName: 'Bot',
    honeypotValue: 'http://spam.example',
    totalQuantity: 1,
    existingOrders: [],
    blockedPhones: [],
    nowMs: now,
  });
  assert.equal(botCheck.blocked, true);

  // Blocked phone -> blocked
  const blockedCheck = evaluateOrderRisk({
    phone: '01811112222',
    address: 'North Jatrabari, Dhaka 1204',
    customerName: 'Spammer',
    totalQuantity: 1,
    existingOrders: [],
    blockedPhones: [{ id: 'b1', phone: '01811112222', reason: 'Fake order', createdAt: '' }],
    nowMs: now,
  });
  assert.equal(blockedCheck.blocked, true);

  // Duplicate + Returned history -> High Risk
  const highRisk = evaluateOrderRisk({
    phone: '01712345678',
    address: 'Dhaka',
    customerName: 'Repeat Buyer',
    totalQuantity: 1,
    existingOrders: [prevOrder],
    blockedPhones: [],
    nowMs: now,
  });
  assert.equal(highRisk.blocked, false);
  assert.equal(highRisk.riskLevel, 'High Risk');
  assert.ok(highRisk.reasons.some((r) => r.includes('Duplicate')));
  assert.ok(highRisk.reasons.some((r) => r.includes('returned/cancelled')));
});

test('brute-force admin login lockout activates after 5 failed attempts', () => {
  const now = 1_700_000_000_000;
  let state = resetLoginLockout();
  for (let i = 0; i < 4; i++) {
    state = recordFailedLogin(state, now);
    assert.equal(getLockoutStatus(state, now).isLocked, false);
  }
  state = recordFailedLogin(state, now);
  const status = getLockoutStatus(state, now);
  assert.equal(status.isLocked, true);
  assert.equal(status.attemptsLeft, 0);
  assert.ok(status.remainingSeconds > 0);
});

test('generateOrdersCsv neutralizes spreadsheet formula injection', () => {
  const csv = generateOrdersCsv([
    {
      id: 'CA-9001',
      customerName: '=CMD()',
      phone: '01712345678',
      division: 'Dhaka',
      district: 'Dhaka',
      upazila: 'Jatrabari',
      address: 'North Jatrabari',
      note: '',
      items: [],
      subtotalBdt: 10000,
      discountBdt: 0,
      deliveryFeeBdt: 0,
      totalBdt: 10000,
      paymentMethod: 'COD',
      status: 'Pending',
      riskLevel: 'Low',
      riskReasons: [],
      createdAt: '2026-12-03T10:00:00Z',
      updatedAt: '2026-12-03T10:00:00Z',
    },
  ]);
  assert.ok(csv.includes("'=CMD()"));
});

test('sanitizePublicMarketingConfig strips private secrets and retains only public IDs', () => {
  const cleaned = sanitizePublicMarketingConfig(
    {
      metaPixelId: '1234567890',
      metaCapiToken: 'EAAB-SECRET-TOKEN',
      steadfastApiKey: 'sf-secret-123',
      ga4MeasurementId: 'G-TEST12345',
    } as Record<string, unknown>,
    {
      metaPixelId: '',
      metaTestEventCode: '',
      metaCapiEndpoint: '',
      ga4MeasurementId: '',
      gtmContainerId: '',
      googleSearchConsoleTag: '',
      bingWebmasterTag: '',
    }
  );
  assert.equal(cleaned.metaPixelId, '1234567890');
  assert.equal(cleaned.ga4MeasurementId, 'G-TEST12345');
  assert.equal('metaCapiToken' in cleaned, false);
  assert.equal('steadfastApiKey' in cleaned, false);
});

test('verifyAdminAuthPayload requires app_metadata.role === admin and rejects non-admin accounts', () => {
  const makeJwt = (payload: Record<string, unknown>) => {
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    return `${header}.${body}.sig`;
  };

  const nonAdminToken = makeJwt({ sub: 'u1', app_metadata: { role: 'customer' } });
  const rejected = verifyAdminAuthPayload({
    access_token: nonAdminToken,
    user: { id: 'u1', email: 'buyer@example.com', app_metadata: { role: 'customer' } },
  });
  assert.equal(rejected.ok, false);
  assert.ok(rejected.error?.includes('administrator privileges'));

  const missingRole = verifyAdminAuthPayload({
    access_token: makeJwt({ sub: 'u2', app_metadata: {} }),
    user: { id: 'u2', email: 'user@example.com', app_metadata: {} },
  });
  assert.equal(missingRole.ok, false);

  const adminToken = makeJwt({ sub: 'a1', app_metadata: { role: 'admin' } });
  const accepted = verifyAdminAuthPayload({
    access_token: adminToken,
    user: { id: 'a1', email: 'admin@chairangan.com', app_metadata: { role: 'admin' } },
  });
  assert.equal(accepted.ok, true);
  assert.equal(accepted.accessToken, adminToken);
});

test('upgraded anti-fraud detects hourly velocity (>2/hr), gibberish/test names, and repeat device across phones', () => {
  const now = new Date('2026-12-03T15:00:00Z').getTime();
  const makeOrder = (overrides: Partial<Order>): Order => ({
    id: 'CA-2001',
    customerName: 'Mahmudul Hasan',
    phone: '01755556666',
    division: 'Dhaka',
    district: 'Dhaka',
    upazila: 'Jatrabari',
    address: 'House 22, Road 4, North Jatrabari, Dhaka',
    note: '',
    items: [],
    subtotalBdt: 15000,
    discountBdt: 0,
    deliveryFeeBdt: 0,
    totalBdt: 15000,
    paymentMethod: 'COD',
    status: 'Pending',
    riskLevel: 'Low',
    riskReasons: [],
    createdAt: new Date(now - 20 * 60 * 1000).toISOString(),
    updatedAt: new Date(now - 20 * 60 * 1000).toISOString(),
    ...overrides,
  });

  // 1. Hourly velocity (>2 orders in 1 hour from same phone)
  const velocityCheck = evaluateOrderRisk({
    phone: '01755556666',
    customerName: 'Mahmudul Hasan',
    address: 'House 22, Road 4, North Jatrabari, Dhaka',
    totalQuantity: 1,
    existingOrders: [
      makeOrder({ id: 'CA-2001', createdAt: new Date(now - 45 * 60 * 1000).toISOString() }),
      makeOrder({ id: 'CA-2002', createdAt: new Date(now - 25 * 60 * 1000).toISOString() }),
    ],
    blockedPhones: [],
    nowMs: now,
  });
  assert.equal(velocityCheck.riskLevel, 'High Risk');
  assert.ok(velocityCheck.reasons.some((r) => r.includes('>2 orders')));

  // 2. Gibberish / test name + fake address
  const gibberishCheck = evaluateOrderRisk({
    phone: '01988887777',
    customerName: 'asdf test',
    address: 'test 1234',
    totalQuantity: 1,
    existingOrders: [],
    blockedPhones: [],
    nowMs: now,
  });
  assert.equal(gibberishCheck.riskLevel, 'High Risk');
  assert.ok(gibberishCheck.reasons.some((r) => r.toLowerCase().includes('test or gibberish')));

  // 3. Same device token used with a different phone number
  const deviceCheck = evaluateOrderRisk({
    phone: '01877776666',
    customerName: 'Rafiqul Islam',
    address: 'House 19, Road 8, Dhanmondi, Dhaka',
    totalQuantity: 1,
    deviceToken: 'dev-abc1234567890',
    existingOrders: [
      makeOrder({
        id: 'CA-2009',
        phone: '01711112222',
        deviceToken: 'dev-abc1234567890',
        createdAt: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
      }),
    ],
    blockedPhones: [],
    nowMs: now,
  });
  assert.equal(deviceCheck.riskLevel, 'High Risk');
  assert.ok(deviceCheck.reasons.some((r) => r.includes('Same device used for multiple orders')));

  // 4. Courier fraud ratio calculation
  const ratio = computeCourierFraudRatio(
    '01755556666',
    [
      makeOrder({ status: 'Delivered' }),
      makeOrder({ id: 'CA-2003', status: 'Returned' }),
      makeOrder({ id: 'CA-2004', status: 'Cancelled' }),
    ],
    'dev-abc1234567890'
  );
  assert.equal(ratio.deliveredCount, 1);
  assert.equal(ratio.cancelledOrReturnedCount, 2);
  assert.equal(ratio.successRatioPct, 33);
  assert.equal(ratio.verdict, 'High Fraud Risk');
});

test('generatePrintableInvoiceHtml escapes untrusted HTML/XSS payloads cleanly', () => {
  const maliciousOrder: Order = {
    id: 'CA-XSS1',
    customerName: '<script>alert("xss")</script>Rahim',
    phone: '01712345678',
    division: 'Dhaka',
    district: 'Dhaka',
    upazila: 'Jatrabari',
    address: '<img src=x onerror=alert(1)> North Jatrabari',
    note: '<b>Leave at gate</b>',
    items: [
      {
        productId: 'p1',
        sku: 'CA-BC-101',
        name: 'Boss Chair <script>',
        unitPriceBdt: 19500,
        quantity: 1,
        lineTotalBdt: 19500,
        imageUrl: '',
      },
    ],
    subtotalBdt: 19500,
    discountBdt: 0,
    deliveryFeeBdt: 0,
    totalBdt: 19500,
    paymentMethod: 'COD',
    status: 'Pending',
    riskLevel: 'Low',
    riskReasons: [],
    createdAt: '2026-12-03T10:00:00Z',
    updatedAt: '2026-12-03T10:00:00Z',
  };

  const html = generatePrintableInvoiceHtml(maliciousOrder, INITIAL_CMS_STATE.settings);
  assert.ok(!html.includes('<script>alert("xss")</script>'));
  assert.ok(!html.includes('<img src=x onerror=alert(1)>'));
  assert.ok(html.includes('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;Rahim'));
  assert.ok(html.includes('North Jatrabari, Dhaka, Bangladesh, 1204'));
  assert.ok(html.includes('৳19,500'));
});


