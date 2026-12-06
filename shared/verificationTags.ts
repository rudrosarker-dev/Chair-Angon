// Server-rendered search-engine ownership verification tags.
// Google/Bing verifiers read the served HTML and do not reliably run the
// SPA's client-side JS, so these tags must be injected by the server
// (Express on Hostinger, Pages Functions middleware on Cloudflare).

export interface VerificationTags {
  googleSearchConsoleTag?: unknown;
  bingWebmasterTag?: unknown;
}

/**
 * Accept either the bare code or a full pasted <meta ... content="..."> tag,
 * then keep only characters valid in verification codes. Anything else
 * (quotes, angle brackets, whitespace) is stripped, so the value can never
 * break out of the attribute.
 */
export function sanitizeVerificationCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let value = raw.trim();
  const contentMatch = value.match(/content\s*=\s*["']([^"']+)["']/i);
  if (contentMatch) value = contentMatch[1].trim();
  return value.replace(/[^A-Za-z0-9._\-+/=]/g, '').slice(0, 200);
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function buildVerificationMetaTags(marketing: VerificationTags | null | undefined): string {
  if (!marketing) return '';
  const tags: string[] = [];
  const google = sanitizeVerificationCode(marketing.googleSearchConsoleTag);
  if (google) {
    tags.push(`<meta name="google-site-verification" content="${escapeAttr(google)}" />`);
  }
  const bing = sanitizeVerificationCode(marketing.bingWebmasterTag);
  if (bing) {
    tags.push(`<meta name="msvalidate.01" content="${escapeAttr(bing)}" />`);
  }
  return tags.join('\n    ');
}

/** Inject tags into <head>, replacing any existing verification metas. */
export function injectVerificationTags(html: string, marketing: VerificationTags | null | undefined): string {
  const tags = buildVerificationMetaTags(marketing);
  const cleaned = html
    .replace(/<meta[^>]+name=["']google-site-verification["'][^>]*>\s*/gi, '')
    .replace(/<meta[^>]+name=["']msvalidate\.01["'][^>]*>\s*/gi, '');
  if (!tags) return cleaned;
  if (/<\/head>/i.test(cleaned)) {
    return cleaned.replace(/<\/head>/i, `    ${tags}\n  </head>`);
  }
  return `${tags}\n${cleaned}`;
}
