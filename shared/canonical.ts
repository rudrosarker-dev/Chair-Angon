// Canonical URL logic shared by the SPA (SeoHead), Express (Hostinger) and
// Cloudflare Pages middleware. index.html ships the homepage canonical, and
// that same HTML is served for every SPA route, so the server must rewrite
// the canonical per request — otherwise crawlers reading the served HTML
// (before/without running JS) see every page canonicalising to the homepage
// ("Alternative page with proper canonical tag" in Search Console).

export const SITE_ORIGIN = 'https://chairangan.com';

// Exact routes rendered by src/App.tsx.
const EXACT_ROUTES = new Set([
  '/',
  '/shop',
  '/checkout',
  '/account',
  '/track-order',
  '/about',
  '/contact',
  '/privacy-policy',
  '/terms',
  '/delivery-return-policy',
]);

// Dynamic routes: App.tsx uses only the first segment after the prefix, so
// /product/<slug>/anything renders (and must canonicalise to) /product/<slug>.
const DYNAMIC_PREFIXES = ['/category/', '/product/', '/order-success/', '/p/'];

/** Normalise a path: strip query/hash, collapse slashes, drop trailing
 *  slash (except root), map /index.html to /, percent-encode segments. */
export function normalizeCanonicalPath(rawPath: string): string {
  let pathname = String(rawPath || '/').split(/[?#]/)[0] || '/';
  if (!pathname.startsWith('/')) pathname = `/${pathname}`;
  pathname = pathname.replace(/\/{2,}/g, '/');
  if (pathname === '/index.html') return '/';
  if (pathname.length > 1) pathname = pathname.replace(/\/+$/, '');
  const segments = pathname.split('/').filter(Boolean).map((segment) => {
    try {
      return encodeURIComponent(decodeURIComponent(segment));
    } catch {
      return encodeURIComponent(segment);
    }
  });
  return segments.length ? `/${segments.join('/')}` : '/';
}

/**
 * Canonical path for a request/rendered route, mirroring App.tsx + SeoHead:
 * - known exact/dynamic pages self-canonicalise
 * - /admin/* canonicalises to /admin (AdminLayout's canonicalPath)
 * - unknown paths render HomePage, so they canonicalise to / rather than
 *   letting junk URLs index themselves
 */
export function canonicalPathForRoute(rawPath: string): string {
  const pathname = normalizeCanonicalPath(rawPath);
  if (EXACT_ROUTES.has(pathname)) return pathname;
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return '/admin';
  for (const prefix of DYNAMIC_PREFIXES) {
    if (pathname.startsWith(prefix)) {
      const slug = pathname.slice(prefix.length).split('/')[0];
      if (slug) return `${prefix}${slug}`;
    }
  }
  return '/';
}

export function canonicalUrlForPath(rawPath: string): string {
  const path = canonicalPathForRoute(rawPath);
  return path === '/' ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${path}`;
}

function escapeAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/** Rewrite <link rel="canonical"> and og:url in served HTML for this route. */
export function injectCanonical(html: string, rawPath: string): string {
  const href = escapeAttr(canonicalUrlForPath(rawPath));
  const canonicalTag = `<link rel="canonical" href="${href}" />`;
  const ogUrlTag = `<meta property="og:url" content="${href}" />`;

  // Note: detect presence by regex, not by string change — for the homepage
  // the replacement is identical to the baked-in tag.
  let seenCanonical = false;
  let out = html.replace(/<link[^>]+rel=["']canonical["'][^>]*>/gi, () => {
    if (seenCanonical) return '';
    seenCanonical = true;
    return canonicalTag;
  });
  if (!/<link[^>]+rel=["']canonical["']/i.test(html)) {
    out = /<\/head>/i.test(out)
      ? out.replace(/<\/head>/i, `    ${canonicalTag}\n  </head>`)
      : `${canonicalTag}\n${out}`;
  }

  if (/<meta[^>]+property=["']og:url["']/i.test(out)) {
    let seenOgUrl = false;
    return out.replace(/<meta[^>]+property=["']og:url["'][^>]*>/gi, () => {
      if (seenOgUrl) return '';
      seenOgUrl = true;
      return ogUrlTag;
    });
  }
  return /<\/head>/i.test(out)
    ? out.replace(/<\/head>/i, `    ${ogUrlTag}\n  </head>`)
    : `${ogUrlTag}\n${out}`;
}
