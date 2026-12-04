/**
 * Security Hardening Utilities:
 * - Strict allowlist Rich Text HTML sanitizer (XSS Defense)
 * - Safe URL validation
 * - Escaped JSON-LD serialization (\u003c escaping)
 * - Image upload MIME allowlist (strictly blocks SVG to prevent Stored SVG XSS)
 */

const ALLOWED_TAGS = new Set([
  'b',
  'strong',
  'i',
  'em',
  'u',
  'span',
  'p',
  'br',
  'ul',
  'ol',
  'li',
  'a',
]);

const VOID_TAGS = new Set(['br']);

const STRIP_CONTENT_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'svg',
  'math',
  'template',
  'noscript',
]);

const SAFE_COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|[a-zA-Z]{3,20})$/;
const SAFE_ALIGN_RE = /^(left|center|right|justify)$/;
const SAFE_FONT_SIZE_RE = /^(\d{1,2}(\.\d+)?(px|rem|em)|small|medium|large|x-large)$/;

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '#';

  // Strip control chars and whitespace inside scheme checks
  const normalized = trimmed.replace(/[\u0000-\u001F\u007F\s]+/g, '').toLowerCase();

  if (
    normalized.startsWith('javascript:') ||
    normalized.startsWith('vbscript:') ||
    normalized.startsWith('data:')
  ) {
    return '#';
  }

  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('#') ||
    normalized.startsWith('https://') ||
    normalized.startsWith('http://') ||
    normalized.startsWith('mailto:') ||
    normalized.startsWith('tel:')
  ) {
    return trimmed;
  }

  return '#';
}

function sanitizeInlineStyle(styleValue: string): string {
  const declarations = styleValue.split(';');
  const safeParts: string[] = [];

  for (const decl of declarations) {
    const colonIdx = decl.indexOf(':');
    if (colonIdx === -1) continue;
    const prop = decl.slice(0, colonIdx).trim().toLowerCase();
    const val = decl.slice(colonIdx + 1).trim();
    if (!val) continue;

    // Block css expression/url/javascript payloads
    const lowerVal = val.toLowerCase();
    if (
      lowerVal.includes('url(') ||
      lowerVal.includes('expression(') ||
      lowerVal.includes('javascript:') ||
      lowerVal.includes('@import')
    ) {
      continue;
    }

    if (prop === 'color' && SAFE_COLOR_RE.test(val)) {
      safeParts.push(`color: ${val}`);
    } else if (prop === 'text-align' && SAFE_ALIGN_RE.test(lowerVal)) {
      safeParts.push(`text-align: ${lowerVal}`);
    } else if (prop === 'font-size' && SAFE_FONT_SIZE_RE.test(lowerVal)) {
      safeParts.push(`font-size: ${lowerVal}`);
    }
  }

  return safeParts.join('; ');
}

/**
 * Pure allowlist HTML sanitizer (runtime-agnostic: works in both Browser and Node).
 * Strips dangerous tags/contents (<script>, <iframe>, <svg>, etc.), strips all `on*` handlers,
 * allows only safe formatting tags, safe `style` (color, text-align, font-size), and safe `a[href]`.
 */
export function sanitizeRichHtml(input: string): string {
  if (!input || typeof input !== 'string') return '';

  // Remove HTML comments
  let cleaned = input.replace(/<!--[\s\S]*?-->/g, '');

  // Strip dangerous container tags along with their inner content
  for (const dangerous of STRIP_CONTENT_TAGS) {
    const pairRe = new RegExp(`<${dangerous}\\b[^>]*>[\\s\\S]*?<\\/${dangerous}\\s*>`, 'gi');
    const selfRe = new RegExp(`<${dangerous}\\b[^>]*\\/?>`, 'gi');
    cleaned = cleaned.replace(pairRe, '').replace(selfRe, '');
  }

  // Process remaining tags via strict allowlist
  const tagRe = /<\/?([a-zA-Z0-9-]+)([^>]*)>/g;
  return cleaned.replace(tagRe, (fullMatch, rawTagName: string, rawAttrs: string) => {
    const tagName = rawTagName.toLowerCase();
    const isClosing = fullMatch.startsWith('</');

    if (!ALLOWED_TAGS.has(tagName)) {
      return '';
    }

    if (isClosing) {
      return VOID_TAGS.has(tagName) ? '' : `</${tagName}>`;
    }

    if (VOID_TAGS.has(tagName)) {
      return '<br />';
    }

    // Parse attributes safely
    const safeAttrs: string[] = [];
    const attrRe = /([a-zA-Z0-9_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;
    let attrMatch: RegExpExecArray | null;
    while ((attrMatch = attrRe.exec(rawAttrs)) !== null) {
      const attrName = attrMatch[1].toLowerCase();
      const attrVal = attrMatch[2] ?? attrMatch[3] ?? attrMatch[4] ?? '';

      // Explicitly block all event handlers (onclick, onerror, onload, etc.)
      if (attrName.startsWith('on')) continue;

      if (attrName === 'style') {
        const safeStyle = sanitizeInlineStyle(attrVal);
        if (safeStyle) {
          safeAttrs.push(`style="${escapeHtml(safeStyle)}"`);
        }
      } else if (tagName === 'a' && attrName === 'href') {
        const safeHref = sanitizeUrl(attrVal);
        safeAttrs.push(`href="${escapeHtml(safeHref)}"`);
        if (safeHref.startsWith('http://') || safeHref.startsWith('https://')) {
          safeAttrs.push('rel="noopener noreferrer"');
          safeAttrs.push('target="_blank"');
        }
      }
    }

    return safeAttrs.length > 0 ? `<${tagName} ${safeAttrs.join(' ')}>` : `<${tagName}>`;
  });
}

export function stripHtmlToText(html: string): string {
  return sanitizeRichHtml(html)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Escapes `<`, `>`, and `&` in JSON-LD script blocks to prevent `</script>` breakout XSS.
 */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function sanitizeSafeImageSrc(rawSrc: string | undefined): string {
  const trimmed = (rawSrc || '').trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();

  // Strictly block SVG & executable data/script schemes
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:text/') ||
    lower.startsWith('data:image/svg') ||
    lower.includes('.svg')
  ) {
    return '';
  }

  if (
    /^data:image\/(webp|png|jpeg|jpg|avif);base64,[a-z0-9+/=\s]+$/i.test(trimmed) ||
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }

  return '';
}

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/webp',
  'image/png',
  'image/jpeg',
  'image/avif',
]);

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB

export function validateImageUpload(file: {
  name: string;
  type: string;
  size: number;
}): { ok: boolean; error?: string } {
  const lowerName = (file.name || '').toLowerCase().trim();
  const lowerType = (file.type || '').toLowerCase().trim();

  if (lowerType === 'image/svg+xml' || lowerName.endsWith('.svg')) {
    return {
      ok: false,
      error: 'SVG uploads are blocked for security (Stored XSS prevention). Use WebP, PNG, JPEG, or AVIF.',
    };
  }

  if (!ALLOWED_IMAGE_MIME_TYPES.has(lowerType)) {
    return {
      ok: false,
      error: 'Unsupported file type. Allowed formats: WebP, PNG, JPEG, AVIF.',
    };
  }

  if (file.size <= 0 || file.size > MAX_UPLOAD_BYTES) {
    return {
      ok: false,
      error: 'File exceeds the 5MB maximum upload limit.',
    };
  }

  return { ok: true };
}
