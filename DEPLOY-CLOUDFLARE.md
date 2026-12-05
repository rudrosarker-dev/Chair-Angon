# CHAIR ANGAN — Neon + Cloudflare Pages deploy

## Architecture

- Frontend: Vite build (`npm run build`) → `dist`, served by Cloudflare Pages.
- API: `functions/api/[[path]].ts` (Pages Functions, Workers runtime) — same
  routes/response shapes as the Express server in `server/index.ts`.
- Database: Neon PostgreSQL via `@neondatabase/serverless` (HTTP driver).
  The function creates the tables from `neon/schema.sql` idempotently on
  first use; running the SQL in the Neon SQL editor also works.
- SPA fallback: `public/_redirects`. Security headers: `public/_headers`.

## Cloudflare Pages project settings

- Framework preset: None (or Vite)
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: `/`
- Production branch: `main`

## Environment variables (Production)

Set in Workers & Pages → chair-angon → Settings → Variables and Secrets.
Mark secret values as **Secret** (encrypted).

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Neon pooled connection string (`-pooler` host, `sslmode=require`) |
| `AUTH_SECRET` | 64-char random hex (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `ADMIN_EMAIL` | Admin login email (also the only Google account that gets admin role) |
| `ADMIN_PASSWORD` | Strong admin password, min 8 chars — never reuse the demo password in the code |
| `APP_URL` | Real deployed origin, e.g. `https://chair-angon.pages.dev` (custom domain once attached) |
| `ALLOWED_ORIGIN` | Same as `APP_URL` |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID (optional until Google login is enabled) |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret (optional) |
| `META_PIXEL_ID` | Meta Pixel ID (optional) |
| `META_CAPI_ACCESS_TOKEN` | Meta Conversions API token (optional) |

Courier variables (`STEADFAST_*`, `PATHAO_*`, `REDX_API_TOKEN`) are
intentionally **not** set. Courier booking then returns a clear error;
manual tracking ID and Own Delivery still work. Add them later to enable
1-tap booking — no code change needed.

After changing variables, redeploy (Deployments → Retry deployment) so the
new values take effect.

## Google OAuth

In Google Cloud Console, add the authorized redirect URI for the deployed
origin: `https://<your-domain>/api/auth/google/callback`
(and the `*.pages.dev` origin too while testing).

## Verify

- `GET /api/health` → `{"ok":true,"backend":true,"dbConfigured":true,...}`
- `GET /api/cms/public` → catalog JSON
- Open `/shop` directly (deep link) → SPA loads, no 404
- Admin login with `ADMIN_EMAIL` / `ADMIN_PASSWORD`
