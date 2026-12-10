# Ser Accessories (سِـر)

Luxury jewelry e-commerce (rings and customizable bracelets) in black & gold.
**Phase 6A: production hardening (MongoDB rate limiting, receipt re-upload, stale order expiry, CSP/security headers, SEO/sitemap/JSON-LD, env validation, safe logging, and AWS Amplify compatibility).**

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS v4
- next-intl — locales `ar` (default, RTL) and `en`, routes `/ar` and `/en`
- MongoDB + Mongoose (models, transactions, cached server reads, idempotent seed script)
- AWS S3 (`@aws-sdk/client-s3`, presigned POST + HeadObject verification + presigned GET)
- Zod (shared client/server schemas) + Jose + bcryptjs
- ESLint + Prettier, absolute imports with `@/`

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
# set MONGODB_URI, AUTH_SECRET, ORDER_TOKEN_SECRET, ADMIN_SEED_EMAIL, ADMIN_SEED_PASSWORD,
# S3_REGION, S3_BUCKET (and AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY locally)

# 3. Seed MongoDB (idempotent: 12 products, 27 Egypt governorates, settings, owner admin)
npm run seed

# 4. Run the dev server
npm run dev
```

Open <http://localhost:3000> (redirects to `/ar`).
Checkout: `/ar/checkout` or `/en/checkout`.
Track order: `/ar/track` or `/en/track`.
Admin login: `/ar/admin/login` or `/en/admin/login`.
Design system: `/ar/design-system` or `/en/design-system`.

Requires Node.js 22 (`>=22 <23`, pinned in `package.json` and `.nvmrc`). The production build downloads Google Fonts (network required), while MongoDB-backed storefront pages render dynamically at request time using tagged `unstable_cache` (`revalidate: 300`) so `npm run build` does not require a live database connection.

## S3 Bucket Assumptions (Private Bucket)

- Keep **Block All Public Access** enabled; no objects are public.
- Browser uploads (`receipts/` max 5 MB, `custom/` max 10 MB, admin `products/` and `banners/` max 8 MB) use `createPresignedPost`. Configure bucket **CORS** to allow `POST` from your site origin (`NEXT_PUBLIC_SITE_URL`) with `AllowedHeaders: ["*"]` and `AllowedMethods: ["POST"]`.
- Server IAM permissions required on the bucket:
  - Bucket ARN (`arn:aws:s3:::<S3_BUCKET>`): `s3:ListBucket`
  - Object ARN (`arn:aws:s3:::<S3_BUCKET>/*`): `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject`
  - In production, leave `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` unset so `@aws-sdk/client-s3` uses the attached IAM role / default credential chain.

## Routes & APIs

- Storefront: `/[locale]` · `/[locale]/shop` · `/[locale]/shop/rings` · `/[locale]/shop/bracelets` · `/[locale]/product/[slug]` · `/[locale]/checkout` · `/[locale]/order/[orderNumber]` · `/[locale]/track` · `/[locale]/design-system` · `/sitemap.xml` · `/robots.txt`
- Admin (protected by `src/proxy.ts` + server-side `requireAdminApi`/`requireAdminPage`): `/[locale]/admin/login` · `/[locale]/admin` · `/[locale]/admin/orders` · `/[locale]/admin/orders/[id]` · `/[locale]/admin/products` · `/[locale]/admin/products/new` · `/[locale]/admin/products/[id]` · `/[locale]/admin/shipping` · `/[locale]/admin/coupons` · `/[locale]/admin/banners` · `/[locale]/admin/settings` (owner) · `/[locale]/admin/team` (owner) · `/[locale]/admin/account`
- Public & System APIs (Zod-validated): `GET /api/health` · `POST /api/cron/expire-orders` (`x-cron-secret`) · `GET /api/media/[...key]` · `GET /api/products` · `GET /api/products/[slug]` · `GET /api/shipping-zones` · `GET /api/settings/public` · `POST /api/uploads/presign` · `POST /api/coupons/validate` · `POST /api/orders` · `POST /api/orders/track` · `POST /api/orders/[orderNumber]/receipt`
- Admin APIs: `POST /api/admin/auth/login` · `POST /api/admin/auth/logout` · `GET /api/admin/me` · `GET /api/admin/stats/summary` · `GET /api/admin/orders` · `POST /api/admin/orders/expire` (owner) · `GET /api/admin/orders/export` · `GET /api/admin/orders/[id]` · `PATCH /api/admin/orders/[id]/status` · `POST /api/admin/orders/[id]/notes` · `GET/POST /api/admin/products` · `GET/PATCH/DELETE /api/admin/products/[id]` · `GET /api/admin/shipping` · `PATCH /api/admin/shipping/[id]` · `POST /api/admin/shipping/bulk` · `GET/POST /api/admin/coupons` · `PATCH/DELETE /api/admin/coupons/[id]` · `GET/POST /api/admin/banners` · `PATCH/DELETE /api/admin/banners/[id]` · `POST /api/admin/banners/reorder` · `GET/PATCH /api/admin/settings` (owner) · `POST /api/admin/test-data/reset` (owner) · `GET/POST /api/admin/team` (owner) · `PATCH /api/admin/team/[id]` (owner) · `POST /api/admin/account/password` · `GET /api/admin/diagnostics/ip` (owner, diagnostics-gated)

## Phase 5A (Orders & Payment Review Admin)

- **Dashboard & Polling:** KPIs (awaiting review, today's orders, monthly confirmed revenue, to ship, low stock `<= 3`), oldest-first review queue, and 45-second sidebar badge polling.
- **Orders List & CSV Export:** Multi-status, payment method, governorate, and date filters, Arabic-Indic digit search, server-side pagination/sorting, and UTF-8 BOM CSV export.
- **Order Detail & Security:** On-demand 5-minute presigned S3 GET links (`Cache-Control: no-store`) for payment receipts (zoom/rotate/PDF) and custom bracelet photos, strict status workflow with owner-only post-confirmation cancellation (`cancelOrderAndRestoreStock`), optimistic concurrency (`version`), internal team notes, audit history, shipping tracking fields, and print packing sheets.

## Deploy compatibility (AWS Amplify & Next.js 16)

- **Node.js 22 pinned:** `package.json` specifies `"engines": { "node": ">=22 <23" }` and `.nvmrc` specifies `22`.
- **AWS Amplify Hosting compatibility:**
  - **No Edge runtime routes:** Every page and API route runs on the standard Node.js runtime (`export const runtime = "edge"` is not used anywhere).
  - **No `unstable_after`:** Background work does not rely on `unstable_after`; stale order expiry uses `POST /api/cron/expire-orders` and synchronous throttled checks on admin dashboard loads.
  - **No reliance on on-demand ISR:** All database-backed storefront and admin pages use `export const dynamic = "force-dynamic"`, and cached reads (`unstable_cache`) include a 300-second TTL (`revalidate: 300`) fallback alongside `revalidateTag` calls.
- **Ready fallback plan to Next.js 15.x (do NOT apply unless Amplify build requires 15.x):**
  1. **`package.json`:** Pin `next` and `eslint-config-next` to `15.x` (keeping React 19 compatibility) and remove `@tailwindcss/turbopack` in favor of `@tailwindcss/postcss`.
  2. **`src/proxy.ts` -> `src/middleware.ts`:** Rename `src/proxy.ts` to `src/middleware.ts` and rename `export default async function proxy(...)` to `export default async function middleware(...)`.
  3. **`revalidateTag(tag, "max")` -> `revalidateTag(tag)`:** Remove the 2nd `"max"` cacheLife argument in `src/lib/orders/service.ts` and `src/lib/admin/{products,shipping,banners,settings}-service.ts`.
  4. **`LayoutProps` / `PageProps`:** Replace `LayoutProps<"/[locale]">` (`src/app/[locale]/layout.tsx`) and `PageProps<"/[locale]/design-system">` (`src/app/[locale]/(store)/design-system/page.tsx`) with explicit `{ params: Promise<{ locale: string }>; children?: ReactNode }`.
  5. **`next.config.ts` & CSS:** Remove top-level `turbopack.rules`, add `postcss.config.mjs` with `@tailwindcss/postcss`, and ensure `eslint.config.mjs` matches `eslint-config-next@15`.

## Amplify deployment

- **Build spec (`amplify.yml`):** Configured for Next.js SSR (`preBuild: npm ci`, writes only runtime env vars into `.env.production` via `env | grep`, runs `npm run build`, outputs `.next`).
- **Required Amplify environment variable NAMES (configure in Amplify Console -> App settings -> Environment variables):**
  - `MONGODB_URI`
  - `AUTH_SECRET` (`32+` characters)
  - `ORDER_TOKEN_SECRET` (`32+` characters, distinct from `AUTH_SECRET`)
  - `CRON_SECRET` (`32+` characters)
  - `S3_BUCKET`
  - `S3_REGION` (do **not** use `AWS_REGION` — Amplify Hosting reserves/forbids variable names starting with `AWS`)
  - `NEXT_PUBLIC_SITE_URL` (canonical `https://...` URL, no trailing slash)
  - Optional: `TRUSTED_PROXY_HOPS` (default `1` for CloudFront/Amplify)
  - Do **not** set `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `ALLOW_TEST_DATA_RESET=true`, or `ALLOW_DIAGNOSTICS=true` in production.
- **`.env.production` special-character caveat:** `amplify.yml` copies the runtime env vars into `.env.production` via unquoted `env | grep -e '^NAME='`. URL query characters (`?`, `&`, `=`, `@`, `%`) survive intact, while Next.js's `dotenv`/`dotenv-expand` parser treats `#` as a comment and `$` as variable expansion — URL-encode `#` as `%23` and `$` as `%24` in `MONGODB_URI` passwords and avoid `#`/`$` in secrets.
- **Node 22 setting:** In Amplify Console -> **Build settings -> Build image settings**, select a Node 22 build image (or rely on `.nvmrc` = `22` / `package.json` `engines`).
- **Compute role requirement:** Attach an IAM **SSR Compute Role** in Amplify Hosting -> **App settings -> IAM roles** with access to the private S3 bucket:
  - `s3:ListBucket` on the bucket ARN
  - `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` on the bucket object ARN (`/*`)
- **S3 CORS origins:** In S3 -> **Permissions -> Cross-origin resource sharing (CORS)**, allow `POST` with `AllowedHeaders: ["*"]` from both the Amplify branch domain (`https://<branch>.<appId>.amplifyapp.com`) and your custom production origin(s) (`https://<your-domain>` and `https://www.<your-domain>` if used).
- **MongoDB Atlas network access:** Amplify SSR compute runs on dynamic AWS IPs without a fixed static egress IP unless attached to a VPC NAT gateway. Either configure Atlas VPC Peering / AWS PrivateLink, or allow `0.0.0.0/0` in Atlas Network Access protected by strong SCRAM credentials and mandatory TLS.

## Production checklist

- **Required environment variables (runtime & build):**
  - `MONGODB_URI` — MongoDB Atlas URI (ensure Mongoose indexes sync, including the TTL index on `ratelimits.expiresAt`).
  - `AUTH_SECRET` — Random **32+ character** secret.
  - `ORDER_TOKEN_SECRET` — Random **32+ character** secret (different from `AUTH_SECRET`).
  - `CRON_SECRET` — Random **32+ character** secret used in the `x-cron-secret` (or `Authorization: Bearer`) header for `POST /api/cron/expire-orders`.
  - `NEXT_PUBLIC_SITE_URL` — Canonical HTTPS URL of the storefront (no trailing slash), required in production for metadata, canonical links, sitemap, and `robots.txt`.
  - `S3_REGION` — Set at **both build time** (embedded in `Content-Security-Policy` headers in `next.config.ts`) and **runtime** (AWS SDK S3 client). Use `S3_REGION` instead of `AWS_REGION` on Amplify (`AWS_REGION` only acts as a local-dev fallback when `S3_REGION` is omitted).
  - `S3_BUCKET` — Private S3 bucket name (`Block All Public Access` enabled, CORS allowing `POST` from `NEXT_PUBLIC_SITE_URL`).
  - `ALLOW_TEST_DATA_RESET` — Keep `false` or unset in production (`src/lib/env.ts` fails startup if `"true"` when `NODE_ENV=production`).
  - `TRUSTED_PROXY_HOPS` — Integer count (`1–10`, default `1`) of trusted reverse proxies/CDNs in front of the app (`getClientIp` selects the entry `TRUSTED_PROXY_HOPS` positions from the end of `x-forwarded-for`).
  - `ALLOW_DIAGNOSTICS` / `ALLOW_PROD_DIAGNOSTICS` — Keep `false` (or unset) in production (`src/lib/env.ts` fails startup if `ALLOW_DIAGNOSTICS=true` in production unless `ALLOW_PROD_DIAGNOSTICS=true` is also explicitly set). Only enable both temporarily to hit `GET /api/admin/diagnostics/ip` as owner once on Amplify to confirm `TRUSTED_PROXY_HOPS`, then set both back to `false`.
  - Leave `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` **unset** in production so the Amplify SSR compute role is used automatically.
- **IAM permissions for the SSR compute role:**
  - `s3:ListBucket` on `arn:aws:s3:::<S3_BUCKET>`
  - `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` on `arn:aws:s3:::<S3_BUCKET>/*`
- **Content Security Policy notes:**
  - `next.config.ts` sets strict `CSP`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and production `Strict-Transport-Security`.
  - `'unsafe-inline'` is retained in `script-src` and `style-src` because CSP is configured statically in `next.config.ts` (without per-request nonces), which Next.js App Router requires for inline RSC hydration/JSON-LD scripts and React/Next.js inline `style` attributes.
- **Initial owner seed & cron setup:**
  - Run `NODE_ENV=production ADMIN_SEED_EMAIL=<email> ADMIN_SEED_PASSWORD=<12+ char password> npm run seed` once against the production DB, then sign in and change the owner password on `/admin/account`.
  - Schedule `POST https://<domain>/api/cron/expire-orders` hourly (e.g., AWS EventBridge Scheduler) sending `x-cron-secret: <CRON_SECRET>`.
  - Configure health checks against `GET /api/health` (returns `{ "ok": true }` on HTTP 200).

## Phase 5B (Catalog, Promotions, Settings & Team)

- **Public Media Route:** `GET /api/media/[...key]` streams S3 objects only under `products/` or `banners/` (`404` on `receipts/`, `custom/`, or `..`) with `Cache-Control: public, max-age=31536000, immutable`.
- **Roles:** Both `owner` and `staff` manage Products (staff cannot permanently delete unordered products), Shipping, Coupons, Banners, and their own password (`/admin/account`). **Owner only:** Settings (`/admin/settings`), Team (`/admin/team`), hard-deleting unordered products, and the gated test-data reset tool (`ALLOW_TEST_DATA_RESET=true` outside production).
- **Env Vars:** Add `ALLOW_TEST_DATA_RESET=false` (never `true` in production).
- **Manual Test:** Sign in as the seeded owner (verify forced password warning until updated), create/reorder a product and banner via S3 upload and confirm they render on `/[locale]/shop` and `/[locale]` via `/api/media/...`, test shipping bulk fee update, coupon delete block after use, and staff creation with forced password change on first login.

## Scripts

| Script                 | Purpose                                    |
| ---------------------- | ------------------------------------------ |
| `npm run dev`          | Dev server                                 |
| `npm run seed`         | Seed products, zones, settings, owner user |
| `npm run build`        | Production build                           |
| `npm start`            | Serve the production build                 |
| `npm run lint`         | ESLint                                     |
| `npm run typecheck`    | `tsc --noEmit`                             |
| `npm run format`       | Prettier (write)                           |
| `npm run format:check` | Prettier (check)                           |

## Structure

```
scripts/
  seed.ts                 Idempotent MongoDB seed script
src/
  app/[locale]/
    layout.tsx            <html lang dir>, fonts, providers
    (store)/              Header + Footer layout, home, shop, product, checkout, order, track
    admin/                Protected admin placeholder & login page
  app/api/
    products/             Public product list & detail endpoints
    shipping-zones/       Active Egyptian governorate shipping fees
    settings/public/      Public store settings (WhatsApp, payment handles)
    uploads/presign/      Private S3 presigned POST generator
    coupons/validate/     Promo code validation endpoint
    orders/               Order creation & public tracking endpoints
    admin/                Admin auth & session endpoints
  components/             ui/, layout/, home/, shop/, product/, cart/, checkout/, order/, admin/
  i18n/                   routing, request config, navigation helpers
  lib/
    db.ts                 Cached serverless Mongoose connection
    env.ts                Zod environment validation
    logger.ts             PII/secret-redacted structured JSON logger
    seo.ts                Metadata, canonical/hreflang, Product JSON-LD helpers
    s3.ts                 Private S3 presign, HeadObject verification, presigned GET
    upload-client.ts      Browser XHR uploader with progress & retries
    rate-limit.ts         MongoDB-backed fixed-window rate limiter (TTL)
    schemas/              Shared Zod schemas (checkout, uploads, admin)
    orders/               Order service, receipt re-upload, stale expiry, HMAC token
    data/                 Cached MongoDB queries (products, shipping-zones, settings, banners)
    auth/                 JWT helpers, cookie session, MongoDB login lockout
    api.ts                Consistent JSON response helpers
  messages/               ar.json, en.json
  models/                 Product, ShippingZone, Order, AdminUser, Coupon, Banner, Settings
  proxy.ts                Locale routing + admin route/API protection
```

## Design conventions

- Tokens (`ink`, `charcoal`, `gold`, `gold-light`, `gold-dark`, `cream`, `muted`) live in `@theme` in `src/app/globals.css`.
- `font-heading` / `font-body` and the type scale switch automatically with the locale (`Cinzel` 600–700 + `Inter` 400–600 at 17px / 1.7 for English; `El Messiri` 600–700 + `Cairo` 500–700 at 19px / 1.9 for Arabic).
- Use logical utilities only (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`) so components are RTL-safe.
- No hardcoded UI strings — add keys to **both** `src/messages/ar.json` and `src/messages/en.json`.

## Mobile QA checklist (360px / 390px / 430px · `ar` RTL & `en`)

- **Layout & horizontal overflow:** Open Home, `/shop`, `/product/[slug]`, `/checkout`, `/track`, `/admin/orders`, `/admin/products`, `/admin/shipping`, `/admin/coupons`, and `/admin/team` at `360×800`, `390×844`, and `430×932` in both `ar` and `en` — verify zero horizontal overflow, 2-column shop grid, full-width cart drawer, and stacked admin cards below `md`.
- **Touch targets & keyboards:** Verify header buttons, language switcher, cart/modal close buttons, quantity steppers, variant chips, and admin controls are all `>= 44×44px`, phone fields open a numeric keypad (`type="tel"`, `inputMode="numeric"`), email uses `inputMode="email"`, all inputs use `>= 16px` font size (no iOS zoom), and sticky bottom bars hide when the keyboard is open.
- **Product page & one-handed customization:** Swipe left/right across multi-image product galleries (respecting RTL direction), verify the sticky bottom Add-to-Cart bar shows live price/quantity above safe-area insets, and confirm the bracelet lens customizer works comfortably one-handed.
- **iOS safe areas & viewport:** Confirm `viewport-fit=cover`, `env(safe-area-inset-bottom)` clearance on sticky bars/drawer/footer, and `dvh` sizing (zero `100vh`).
- **Phone uploads & compression:** Test camera capture, gallery selection, HEIC conversion (or clear `UNSUPPORTED_HEIC` message on browsers lacking HEIC decode), receipt/custom photo downscaling (`<= 2000px` JPEG ~0.85), and admin product/banner downscaling (`<= 1600px` WebP ~0.85).
- **Performance & WhatsApp FAB:** Verify hero logo uses `fetchPriority="high"`, below-the-fold images lazy-load cleanly with zero CLS, `prefers-reduced-motion` is respected, and the floating WhatsApp button hides when `whatsappNumber` is unset or keyboard is open and stays above the sticky Add-to-Cart bar on product pages.

## Publishing to GitHub

```bash
gh repo create ser-accessories --private --source=. --remote=origin --push
# or: git remote add origin git@github.com:<you>/ser-accessories.git && git push -u origin main
```
