# CHAIR ANGAN — Hostinger Deployment (Node.js Web App)

Target: Hostinger Unlimited plan, domain **chairangan.com**, database stays on
**Neon PostgreSQL** (same database as the current Cloudflare site — no data
migration). Keep the Cloudflare site (chair-angon.pages.dev) live until
Hostinger is fully verified, then point customers to chairangan.com.

## ⚠️ Important: current hPanel site type

The existing `chairangan.com` website in hPanel was created as a **PHP**
website (PHP 8.3 shown in Site health). A PHP site cannot run this Node.js
app. Options, in order of preference:

1. **Web Apps section**: hPanel → Websites → **Web Apps** → Create / Deploy
   from Git → Node.js app → attach domain chairangan.com. (If Hostinger
   offers this on the Unlimited plan, this is the clean path.)
2. If the domain is locked to the PHP site: delete the PHP website for
   chairangan.com first (it only shows "Coming soon", no real files), then
   create the Node.js Web App with the same domain. **Do not delete until
   you confirm nothing else (email etc.) depends on that site entry.**
   Business email was set up separately — check Email section before deleting.

## Steps

1. hPanel → Websites → **Deploy from Git** (or Web Apps → Create).
2. Connect GitHub, select repository **`rudrosarker-dev/Chair-Angon`**,
   branch **`main`**. Enable auto-deploy on push if offered.
3. App settings:
   - Framework / type: **Node.js** (Express)
   - Node version: **22** (or the newest LTS offered)
   - Build command: `npm run build`
     (builds the frontend into `dist/` and bundles the server into
     `dist-server/index.js`)
   - Start command: `npm start`
     (= `node dist-server/index.js`, listens on Hostinger's `PORT`)
   - Root directory: `/` (repository root)
4. Environment variables (hPanel → app → Environment variables).
   **The owner types the values himself in hPanel — never in code or chat.**
   Same values as currently used on Cloudflare, except APP_URL/ALLOWED_ORIGIN:

   | Name | Value |
   |---|---|
   | `NODE_ENV` | `production` |
   | `APP_URL` | `https://chairangan.com` |
   | `ALLOWED_ORIGIN` | `https://chairangan.com` |
   | `DATABASE_URL` | (Neon pooled connection string — secret) |
   | `AUTH_SECRET` | (secret, ≥32 chars) |
   | `ADMIN_EMAIL` | (secret) |
   | `ADMIN_PASSWORD` | (secret) |
   | `GOOGLE_CLIENT_ID` | (secret) |
   | `GOOGLE_CLIENT_SECRET` | (secret) |

   Do **not** set `PORT` — Hostinger sets it.
   Courier (`STEADFAST_*`, `PATHAO_*`, `REDX_API_TOKEN`) and Meta
   (`META_PIXEL_ID`, `META_CAPI_ACCESS_TOKEN`) stay unset unless enabled later.
5. Google Cloud Console → APIs & Services → Credentials → OAuth client
   **"Chair Angan Web"** → add:
   - Authorized JavaScript origin: `https://chairangan.com`
   - Authorized redirect URI: `https://chairangan.com/api/auth/google/callback`
   (Keep the chair-angon.pages.dev entries until Cloudflare is retired.)
6. Deploy, then verify on https://chairangan.com:
   - [ ] Home + /shop load, products show (15)
   - [ ] `https://chairangan.com/api/health` → `ok:true, dbConfigured:true, googleOAuthConfigured:true`
   - [ ] Google login works; admin email/password login at /admin works
   - [ ] Place a COD test order → order-success page → **Download Invoice**
         saves a real PDF (test on iPhone Safari + Messenger in-app browser)
   - [ ] Track order with ID + phone works
   - [ ] Admin panel: orders, status change, CMS save work
   - [ ] Hard refresh: no font swap, hero slides clean
7. Only after all checks pass: announce chairangan.com. Keep Cloudflare
   deployment as fallback for a few days, then decide whether to retire it.

## Notes

- The Express server serves `dist/` (SPA fallback), `/api/*`, security
  headers, same-origin checks and rate limits — parity with the Cloudflare
  Functions API, same `chair_angan_*` Neon tables, same cookie names.
- Invoice PDF: `GET /api/orders/:id/invoice.pdf` (owner session, admin, or
  `?phone=` matching the order). Real server-generated PDF — downloads work
  on iPhone Safari and Messenger/Facebook in-app browsers.
- Shared hosting limits (Unlimited): process limit applies; if traffic
  grows, move the same build to a VPS/Cloud plan without code changes.
