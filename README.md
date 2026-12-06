# Ser Accessories (سِـر)

Luxury jewelry e-commerce (rings and customizable bracelets) in black & gold.
**Phase 5B: full admin suite (Products, Shipping, Coupons, Banners, Settings, Team & Account) + private-bucket media streaming.**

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
# AWS_REGION, S3_BUCKET (and AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY locally)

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

Requires Node.js 20.9+. The production build downloads Google Fonts (network required), while MongoDB-backed storefront pages render dynamically at request time using tagged `unstable_cache` (`revalidate: 300`) so `npm run build` does not require a live database connection.

## S3 Bucket Assumptions (Private Bucket)

- Keep **Block All Public Access** enabled; no objects are public.
- Browser uploads (`receipts/` max 5 MB, `custom/` max 10 MB) use `createPresignedPost`. Configure bucket **CORS** to allow `POST` from your site origin (`NEXT_PUBLIC_SITE_URL` / `http://localhost:3000`) with `AllowedHeaders: ["*"]` and `AllowedMethods: ["POST"]`.
- Server IAM permissions required on `arn:aws:s3:::<S3_BUCKET>/*`: `s3:PutObject` (for presigned POST), `s3:GetObject` (HeadObject verification, admin presigned GET, and `/api/media/[...key]` public catalog/banner streaming), and `s3:DeleteObject` (when `ALLOW_TEST_DATA_RESET=true` in non-production). In production, leave `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` unset so the SDK uses the attached IAM role.

## Routes & APIs

- Storefront: `/[locale]` · `/[locale]/shop` · `/[locale]/shop/rings` · `/[locale]/shop/bracelets` · `/[locale]/product/[slug]` · `/[locale]/checkout` · `/[locale]/order/[orderNumber]` · `/[locale]/track` · `/[locale]/design-system`
- Admin (protected by `src/proxy.ts` + server-side `requireAdminApi`/`requireAdminPage`): `/[locale]/admin/login` · `/[locale]/admin` · `/[locale]/admin/orders` · `/[locale]/admin/orders/[id]` · `/[locale]/admin/products` · `/[locale]/admin/products/new` · `/[locale]/admin/products/[id]` · `/[locale]/admin/shipping` · `/[locale]/admin/coupons` · `/[locale]/admin/banners` · `/[locale]/admin/settings` (owner) · `/[locale]/admin/team` (owner) · `/[locale]/admin/account`
- Public APIs (Zod-validated): `GET /api/media/[...key]` · `GET /api/products` · `GET /api/products/[slug]` · `GET /api/shipping-zones` · `GET /api/settings/public` · `POST /api/uploads/presign` · `POST /api/coupons/validate` · `POST /api/orders` · `POST /api/orders/track`
- Admin APIs: `POST /api/admin/auth/login` · `POST /api/admin/auth/logout` · `GET /api/admin/me` · `GET /api/admin/stats/summary` · `GET /api/admin/orders` · `GET /api/admin/orders/export` · `GET /api/admin/orders/[id]` · `PATCH /api/admin/orders/[id]/status` · `POST /api/admin/orders/[id]/notes` · `GET/POST /api/admin/products` · `GET/PATCH/DELETE /api/admin/products/[id]` · `GET /api/admin/shipping` · `PATCH /api/admin/shipping/[id]` · `POST /api/admin/shipping/bulk` · `GET/POST /api/admin/coupons` · `PATCH/DELETE /api/admin/coupons/[id]` · `GET/POST /api/admin/banners` · `PATCH/DELETE /api/admin/banners/[id]` · `POST /api/admin/banners/reorder` · `GET/PATCH /api/admin/settings` (owner) · `POST /api/admin/test-data/reset` (owner) · `GET/POST /api/admin/team` (owner) · `PATCH /api/admin/team/[id]` (owner) · `POST /api/admin/account/password`

## Phase 5A (Orders & Payment Review Admin)

- **Dashboard & Polling:** KPIs (awaiting review, today's orders, monthly confirmed revenue, to ship, low stock `<= 3`), oldest-first review queue, and 45-second sidebar badge polling.
- **Orders List & CSV Export:** Multi-status, payment method, governorate, and date filters, Arabic-Indic digit search, server-side pagination/sorting, and UTF-8 BOM CSV export.
- **Order Detail & Security:** On-demand 5-minute presigned S3 GET links (`Cache-Control: no-store`) for payment receipts (zoom/rotate/PDF) and custom bracelet photos, strict status workflow with owner-only post-confirmation cancellation (`cancelOrderAndRestoreStock`), optimistic concurrency (`version`), internal team notes, audit history, shipping tracking fields, and print packing sheets.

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
    db.ts                 Cached Mongoose connection
    s3.ts                 Private S3 presign, HeadObject verification, presigned GET
    upload-client.ts      Browser XHR uploader with progress & retries
    rate-limit.ts         In-memory per-IP rate limiter
    schemas/              Shared Zod schemas (checkout, uploads)
    orders/               Order service, HMAC confirmation token, coupon evaluation
    data/                 Cached MongoDB queries (products, shipping-zones, settings)
    auth/                 JWT helpers, cookie session, login rate limiter
    api.ts                Consistent JSON response helpers
  messages/               ar.json, en.json
  models/                 Product, ShippingZone, Order, AdminUser, Coupon, Banner, Settings
  proxy.ts                Locale routing + admin route/API protection
```

## Design conventions

- Tokens (`ink`, `charcoal`, `gold`, `gold-light`, `gold-dark`, `cream`, `muted`) live in `@theme` in `src/app/globals.css`.
- `font-heading` / `font-body` switch automatically with the locale (Cinzel + Cormorant Garamond for English, Reem Kufi + Noto Naskh Arabic for Arabic).
- Use logical utilities only (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`) so components are RTL-safe.
- No hardcoded UI strings — add keys to **both** `src/messages/ar.json` and `src/messages/en.json`.

## Publishing to GitHub

```bash
gh repo create ser-accessories --private --source=. --remote=origin --push
# or: git remote add origin git@github.com:<you>/ser-accessories.git && git push -u origin main
```
