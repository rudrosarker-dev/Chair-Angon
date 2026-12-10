import { useEffect } from 'react';
import { canonicalUrlForPath } from '../../shared/canonical';
import { serializeJsonLd } from '../utils/security';

interface SeoHeadProps {
  title: string;
  description: string;
  canonicalPath?: string;
  schemas?: Record<string, unknown>[];
  googleVerification?: string;
  bingVerification?: string;
}

export function SeoHead({
  title,
  description,
  canonicalPath,
  schemas = [],
  googleVerification,
  bingVerification,
}: SeoHeadProps) {
  useEffect(() => {
    document.title = title;

    const setMeta = (attr: 'name' | 'property', key: string, content: string) => {
      if (!content) return;
      let el = document.querySelector(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    setMeta('name', 'description', description);
    setMeta('property', 'og:title', title);
    setMeta('property', 'og:description', description);
    setMeta('name', 'twitter:title', title);
    setMeta('name', 'twitter:description', description);

    if (googleVerification) {
      setMeta('name', 'google-site-verification', googleVerification);
    }
    if (bingVerification) {
      setMeta('name', 'msvalidate.01', bingVerification);
    }

    // Always the production origin (not window.location.origin, which would
    // canonicalise pages.dev/preview hosts to themselves). The server already
    // rewrites this in served HTML; this keeps SPA navigation in sync.
    const canonicalHref = canonicalUrlForPath(canonicalPath ?? window.location.pathname);
    let canonical = document.querySelector('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.setAttribute('href', canonicalHref);
    setMeta('property', 'og:url', canonicalHref);

    // Inject \u003c-escaped JSON-LD scripts cleanly
    const existing = document.querySelectorAll('script[data-chairangan-jsonld="true"]');
    existing.forEach((node) => node.remove());

    const created: HTMLScriptElement[] = [];
    for (const schema of schemas) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-chairangan-jsonld', 'true');
      script.textContent = serializeJsonLd(schema);
      document.head.appendChild(script);
      created.push(script);
    }

    return () => {
      created.forEach((node) => node.remove());
    };
  }, [title, description, canonicalPath, schemas, googleVerification, bingVerification]);

  return null;
}
