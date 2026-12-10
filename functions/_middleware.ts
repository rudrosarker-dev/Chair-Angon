// Cloudflare Pages middleware: server-render Google/Bing ownership
// verification metas into served HTML. Pages serves index.html statically
// (SPA fallback via _redirects) and verifiers do not run SPA JS, so the
// client-side SeoHead tags alone fail verification. Codes come from CMS
// marketing settings in Neon, cached briefly per isolate.
import { neon } from '@neondatabase/serverless';
import { INITIAL_CMS_STATE } from '../src/data/seedData';
import { injectCanonical } from '../shared/canonical';
import { injectVerificationTags, type VerificationTags } from '../shared/verificationTags';

interface Env {
  DATABASE_URL?: string;
}

interface MiddlewareContext {
  request: Request;
  env: Env;
  next: () => Promise<Response>;
}

let cache: { at: number; marketing: VerificationTags } | null = null;

async function loadVerificationTags(env: Env): Promise<VerificationTags> {
  if (cache && Date.now() - cache.at < 60_000) return cache.marketing;
  let marketing: VerificationTags = INITIAL_CMS_STATE.settings.marketing;
  try {
    if (env.DATABASE_URL) {
      const sql = neon(env.DATABASE_URL);
      const rows = (await sql.query(
        `SELECT payload->'settings'->'marketing' AS marketing
           FROM chair_angan_cms_documents WHERE key = $1 LIMIT 1`,
        ['public_catalog']
      )) as Array<{ marketing: VerificationTags | null }>;
      if (rows[0]?.marketing) marketing = rows[0].marketing;
    }
  } catch {
    // DB hiccup: serve HTML without tags rather than failing the page.
  }
  cache = { at: Date.now(), marketing };
  return marketing;
}

export async function onRequest(context: MiddlewareContext): Promise<Response> {
  const { request } = context;
  const url = new URL(request.url);
  const accept = request.headers.get('accept') || '';
  const isHtmlNavigation =
    request.method === 'GET' &&
    !url.pathname.startsWith('/api/') &&
    accept.includes('text/html') &&
    (!/\.[a-z0-9]+$/i.test(url.pathname) || /\.html$/i.test(url.pathname));

  const response = await context.next();
  if (!isHtmlNavigation) return response;
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('text/html')) return response;

  try {
    const [html, marketing] = await Promise.all([
      response.clone().text(),
      loadVerificationTags(context.env),
    ]);
    // Also rewrite the homepage canonical baked into index.html to this
    // route, so each page self-canonicalises in the served HTML.
    const injected = injectCanonical(injectVerificationTags(html, marketing), url.pathname);
    if (injected === html) return response;
    const headers = new Headers(response.headers);
    headers.delete('content-length');
    headers.set('cache-control', 'no-cache');
    return new Response(injected, { status: response.status, headers });
  } catch {
    return response;
  }
}
