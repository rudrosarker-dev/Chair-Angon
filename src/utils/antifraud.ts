import type { BlockedPhone, Order, RiskLevel } from '../types/cms';

export const BD_MOBILE_REGEX = /^(?:\+88|88)?(01[3-9]\d{8})$/;

export const CHECKOUT_COOLDOWN_MS = 45_000; // 45s rate limit per device
export const DUPLICATE_WINDOW_MS = 10 * 60 * 1000; // 10 min duplicate check
export const HOURLY_VELOCITY_WINDOW_MS = 60 * 60 * 1000; // 1 hour velocity window
export const DEVICE_TOKEN_STORAGE_KEY = 'chair_angan_device_fp_v1';

const TEST_OR_GIBBERISH_TOKENS = new Set([
  'test',
  'testing',
  'asdf',
  'asdfg',
  'asdfgh',
  'qwer',
  'qwerty',
  'zxcv',
  'zxcvb',
  'fake',
  'demo',
  'dummy',
  'spam',
  'abc',
  'abcd',
  'xyz',
  '123',
  '1234',
  '12345',
  '123456',
  '0000',
  '00000',
  'none',
  'null',
  'na',
  'n/a',
  'admin',
  'aaa',
  'bbb',
  'ccc',
  'xxx',
]);

export function normalizeBdPhone(raw: string): string | null {
  const cleaned = (raw || '').replace(/[\s\-().]/g, '');
  const match = cleaned.match(BD_MOBILE_REGEX);
  return match ? match[1] : null;
}

/**
 * Generates or retrieves a persistent browser-level device token used solely
 * to detect repeat fake COD orders placed from the same device even when phone numbers change.
 */
export function getOrCreateDeviceToken(): string {
  if (typeof window === 'undefined') return 'dev-server';
  try {
    const existing = window.localStorage.getItem(DEVICE_TOKEN_STORAGE_KEY);
    if (existing && existing.startsWith('dev-') && existing.length >= 12) {
      return existing;
    }
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const token = `dev-${randomPart}`;
    window.localStorage.setItem(DEVICE_TOKEN_STORAGE_KEY, token);
    return token;
  } catch {
    return 'dev-ephemeral';
  }
}

export function detectSuspiciousName(rawName: string): string | null {
  const trimmed = (rawName || '').trim();
  if (trimmed.length < 3) {
    return 'Suspiciously short customer name (<3 chars)';
  }
  if (/^\d+$/.test(trimmed.replace(/\s+/g, ''))) {
    return 'Numeric-only customer name detected';
  }
  if (/(.)\1{3,}/i.test(trimmed)) {
    return 'Repeated gibberish characters in customer name';
  }
  const words = trimmed
    .toLowerCase()
    .split(/[\s._\-/]+/)
    .filter(Boolean);
  if (
    words.some((w) => TEST_OR_GIBBERISH_TOKENS.has(w)) ||
    /^(?:asdf|qwer|zxcv|1234|test)/i.test(trimmed.replace(/\s+/g, ''))
  ) {
    return 'Test or gibberish customer name detected';
  }
  return null;
}

export function detectSuspiciousAddress(rawAddress: string): { points: number; reason: string } | null {
  const trimmed = (rawAddress || '').trim();
  if (trimmed.length < 10) {
    return { points: 40, reason: 'Very short/incomplete delivery address' };
  }
  if (/(.)\1{3,}/i.test(trimmed)) {
    return { points: 45, reason: 'Repeated placeholder characters in address' };
  }
  const words = trimmed
    .toLowerCase()
    .split(/[\s,._\-/]+/)
    .filter(Boolean);
  if (words.some((w) => TEST_OR_GIBBERISH_TOKENS.has(w))) {
    return { points: 45, reason: 'Test or fake placeholder word in address' };
  }
  if (words.length < 2 || trimmed.length < 14) {
    return { points: 30, reason: 'Incomplete address (missing house/road detail)' };
  }
  return null;
}

export interface RiskEvaluationInput {
  phone: string;
  address: string;
  customerName: string;
  honeypotValue?: string;
  totalQuantity: number;
  existingOrders: Order[];
  blockedPhones: BlockedPhone[];
  deviceToken?: string;
  lastSubmissionTimestampMs?: number | null;
  nowMs?: number;
}

export interface RiskEvaluationResult {
  blocked: boolean;
  blockReason?: string;
  normalizedPhone: string | null;
  riskLevel: RiskLevel;
  reasons: string[];
}

/**
 * Automated Fake-Order & Bot Shield for Bangladeshi COD Checkout.
 * Enforces:
 * - Invisible honeypot & strict BD mobile regex
 * - Admin phone blocklist & 45s rate-limit cooldown
 * - Hourly phone velocity (>2 orders in 1 hour -> High Risk)
 * - Duplicate phone within 10 minutes & past Returned/Cancelled history
 * - Gibberish/fake name & test-word detector + incomplete address scoring
 * - Device-level repeat-order fingerprint flag across phone numbers
 */
export function evaluateOrderRisk(input: RiskEvaluationInput): RiskEvaluationResult {
  const nowMs = input.nowMs ?? Date.now();

  if (input.honeypotValue && input.honeypotValue.trim().length > 0) {
    return {
      blocked: true,
      blockReason: 'Automated submission detected.',
      normalizedPhone: null,
      riskLevel: 'High Risk',
      reasons: ['Bot honeypot triggered'],
    };
  }

  const normalizedPhone = normalizeBdPhone(input.phone);
  if (!normalizedPhone) {
    return {
      blocked: true,
      blockReason: 'সঠিক বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 017XXXXXXXX বা 019XXXXXXXX)।',
      normalizedPhone: null,
      riskLevel: 'High Risk',
      reasons: ['Invalid BD mobile number format'],
    };
  }

  const isBlocked = input.blockedPhones.some(
    (entry) => normalizeBdPhone(entry.phone) === normalizedPhone || entry.phone === normalizedPhone
  );
  if (isBlocked) {
    return {
      blocked: true,
      blockReason:
        'এই নম্বরটি অর্ডার করার জন্য সীমাবদ্ধ রয়েছে। সহায়তার জন্য কল করুন: +880 1910-048182।',
      normalizedPhone,
      riskLevel: 'High Risk',
      reasons: ['Phone number is on Admin Blocklist'],
    };
  }

  if (
    input.lastSubmissionTimestampMs &&
    nowMs - input.lastSubmissionTimestampMs < CHECKOUT_COOLDOWN_MS
  ) {
    const remainingSec = Math.ceil(
      (CHECKOUT_COOLDOWN_MS - (nowMs - input.lastSubmissionTimestampMs)) / 1000
    );
    return {
      blocked: true,
      blockReason: `অনুগ্রহ করে ${remainingSec} সেকেন্ড পর আবার চেষ্টা করুন।`,
      normalizedPhone,
      riskLevel: 'High Risk',
      reasons: ['Checkout rate-limit cooldown active'],
    };
  }

  const reasons: string[] = [];
  let score = 0;

  const samePhoneOrders = input.existingOrders.filter(
    (o) => normalizeBdPhone(o.phone) === normalizedPhone
  );

  // 1. Hourly phone velocity check (>2 orders in 1 hour => High Risk)
  const ordersInLastHour = samePhoneOrders.filter((o) => {
    const diff = nowMs - new Date(o.createdAt).getTime();
    return diff >= 0 && diff <= HOURLY_VELOCITY_WINDOW_MS;
  });
  if (ordersInLastHour.length >= 2) {
    score += 60;
    reasons.push(`High velocity: >2 orders from same phone in 1 hour (${ordersInLastHour.length + 1} total)`);
  }

  // 2. Duplicate phone within 10 minutes
  const recentDuplicate = samePhoneOrders.find(
    (o) => Math.abs(nowMs - new Date(o.createdAt).getTime()) <= DUPLICATE_WINDOW_MS
  );
  if (recentDuplicate) {
    score += 55;
    reasons.push('Duplicate phone order within 10m');
  }

  // 3. Previous returned or cancelled orders
  const badHistory = samePhoneOrders.filter(
    (o) => o.status === 'Cancelled' || o.status === 'Returned'
  );
  if (badHistory.length > 0) {
    score += 45;
    reasons.push(`Previous returned/cancelled order (${badHistory.length})`);
  }

  // 4. Gibberish / fake / test customer name detector
  const suspiciousNameReason = detectSuspiciousName(input.customerName);
  if (suspiciousNameReason) {
    score += 45;
    reasons.push(suspiciousNameReason);
  }

  // 5. Fake or incomplete delivery address scoring
  const suspiciousAddress = detectSuspiciousAddress(input.address);
  if (suspiciousAddress) {
    score += suspiciousAddress.points;
    reasons.push(suspiciousAddress.reason);
  }

  // 6. Device-level repeat-order fingerprint flag
  const deviceToken = (input.deviceToken || '').trim();
  if (deviceToken && deviceToken !== 'dev-server' && deviceToken !== 'dev-ephemeral') {
    const sameDeviceOrders = input.existingOrders.filter((o) => o.deviceToken === deviceToken);
    const sameDeviceOtherPhones = sameDeviceOrders.filter(
      (o) => normalizeBdPhone(o.phone) !== normalizedPhone
    );
    if (sameDeviceOtherPhones.length > 0) {
      score += 55;
      reasons.push(
        `Same device used for multiple orders (${sameDeviceOtherPhones.length} with other phone)`
      );
    } else if (sameDeviceOrders.length >= 2) {
      score += 35;
      reasons.push(`Same device used for multiple orders (${sameDeviceOrders.length + 1} total)`);
    }
  }

  // 7. Unusually large bulk COD order
  if (input.totalQuantity >= 5) {
    score += 25;
    reasons.push(`High COD quantity (${input.totalQuantity} items)`);
  }

  let riskLevel: RiskLevel = 'Low';
  if (score >= 50) {
    riskLevel = 'High Risk';
  } else if (score >= 25) {
    riskLevel = 'Medium';
  }

  return {
    blocked: false,
    normalizedPhone,
    riskLevel,
    reasons,
  };
}

export interface CourierFraudRatioReport {
  normalizedPhone: string;
  totalOrders: number;
  deliveredCount: number;
  cancelledOrReturnedCount: number;
  pendingCount: number;
  successRatioPct: number | null;
  sameDeviceOrdersCount: number;
  verdict: 'Safe to Ship' | 'Verify by Call First' | 'High Fraud Risk';
}

/**
 * Computes store-level & device-level COD delivery ratio for a given BD mobile number
 * to help Admin verify fake buyers before booking Steadfast / Pathao / RedX.
 */
export function computeCourierFraudRatio(
  phone: string,
  allOrders: Order[],
  deviceToken?: string
): CourierFraudRatioReport {
  const normalizedPhone = normalizeBdPhone(phone) || phone;
  const matching = allOrders.filter(
    (o) => (normalizeBdPhone(o.phone) || o.phone) === normalizedPhone
  );
  const deliveredCount = matching.filter((o) => o.status === 'Delivered').length;
  const cancelledOrReturnedCount = matching.filter(
    (o) => o.status === 'Cancelled' || o.status === 'Returned'
  ).length;
  const pendingCount = matching.length - deliveredCount - cancelledOrReturnedCount;
  const completedCount = deliveredCount + cancelledOrReturnedCount;
  const successRatioPct =
    completedCount > 0 ? Math.round((deliveredCount / completedCount) * 100) : null;

  const sameDeviceOrdersCount =
    deviceToken && deviceToken !== 'dev-server' && deviceToken !== 'dev-ephemeral'
      ? allOrders.filter((o) => o.deviceToken === deviceToken).length
      : 0;

  let verdict: CourierFraudRatioReport['verdict'] = 'Verify by Call First';
  if (
    cancelledOrReturnedCount >= 2 ||
    (successRatioPct !== null && successRatioPct < 60) ||
    matching.some((o) => o.riskLevel === 'High Risk')
  ) {
    verdict = 'High Fraud Risk';
  } else if (deliveredCount >= 1 && cancelledOrReturnedCount === 0) {
    verdict = 'Safe to Ship';
  }

  return {
    normalizedPhone,
    totalOrders: matching.length,
    deliveredCount,
    cancelledOrReturnedCount,
    pendingCount,
    successRatioPct,
    sameDeviceOrdersCount,
    verdict,
  };
}
