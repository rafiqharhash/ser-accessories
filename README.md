# Ser Accessories (سِـر)

Luxury jewelry e-commerce (rings and customizable bracelets) in black & gold.
**Phase 3: MongoDB (Mongoose) data layer, public API routes, and admin auth foundation.**

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS v4
- next-intl — locales `ar` (default, RTL) and `en`, routes `/ar` and `/en`
- MongoDB + Mongoose (models, cached server reads, and idempotent seed script)
- Zod (request validation) + Jose + bcryptjs (JWT httpOnly session auth)
- ESLint + Prettier, absolute imports with `@/`

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
# set MONGODB_URI, AUTH_SECRET, ADMIN_SEED_EMAIL, ADMIN_SEED_PASSWORD

# 3. Seed MongoDB (idempotent: 12 products, 27 Egypt governorates, settings, owner admin)
npm run seed

# 4. Run the dev server
npm run dev
```

Open <http://localhost:3000> (redirects to `/ar`).
Admin login: `/ar/admin/login` or `/en/admin/login`.
Design system: `/ar/design-system` or `/en/design-system`.

Requires Node.js 20.9+. The production build downloads Google Fonts (network required), while MongoDB-backed storefront pages render dynamically at request time using tagged `unstable_cache` (`revalidate: 300`) so `npm run build` does not require a live database connection.

## Routes & APIs

- Storefront: `/[locale]` · `/[locale]/shop` · `/[locale]/shop/rings` · `/[locale]/shop/bracelets` · `/[locale]/product/[slug]` · `/[locale]/design-system`
- Admin (protected by `src/proxy.ts`): `/[locale]/admin/login` · `/[locale]/admin`
- Public APIs (Zod-validated): `GET /api/products` · `GET /api/products/[slug]` · `GET /api/shipping-zones` · `GET /api/settings/public`
- Admin Auth APIs: `POST /api/admin/auth/login` · `POST /api/admin/auth/logout` · `GET /api/admin/me`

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
    (store)/              Header + Footer layout, home, shop, product, design-system
    admin/                Protected admin placeholder & login page
  app/api/
    products/             Public product list & detail endpoints
    shipping-zones/       Active Egyptian governorate shipping fees
    settings/public/      Public store settings (WhatsApp, payment handles)
    admin/                Admin auth & session endpoints
  components/             ui/, layout/, home/, shop/, product/, cart/, admin/
  i18n/                   routing, request config, navigation helpers
  lib/
    db.ts                 Cached Mongoose connection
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
