# Ser Accessories (سِـر)

Luxury jewelry e-commerce (rings and customizable bracelets) in black & gold.
**Phase 1: project setup and design system** — no store features yet.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS v4
- next-intl — locales `ar` (default, RTL) and `en`, routes `/ar` and `/en`
- MongoDB + Mongoose (connection helper only)
- ESLint + Prettier, absolute imports with `@/`

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment
cp .env.example .env.local
# edit .env.local (MONGODB_URI, AWS_REGION, S3_BUCKET, NEXT_PUBLIC_SITE_URL)

# 3. Run the dev server
npm run dev
```

Open <http://localhost:3000> (redirects to `/ar`). Design system: `/ar/design-system`, `/en/design-system`.

Requires Node.js 20.9+. The build downloads Google Fonts, so it needs network access.

## Routes (Phase 2, mock data)

`/[locale]` home · `/[locale]/shop` · `/[locale]/shop/rings` · `/[locale]/shop/bracelets` · `/[locale]/product/[slug]` · `/[locale]/design-system` · `/[locale]/admin` (placeholder).

Products come from `src/lib/mock/products.ts` through the async data layer in `src/lib/products.ts`; the `Product` type is in `src/types/product.ts`. Placeholder SVG images are generated with `node scripts/generate-placeholders.mjs`.

## Scripts

| Script                 | Purpose                    |
| ---------------------- | -------------------------- |
| `npm run dev`          | Dev server                 |
| `npm run build`        | Production build           |
| `npm start`            | Serve the production build |
| `npm run lint`         | ESLint                     |
| `npm run typecheck`    | `tsc --noEmit`             |
| `npm run format`       | Prettier (write)           |
| `npm run format:check` | Prettier (check)           |

## Structure

```
src/
  app/[locale]/
    layout.tsx          <html lang dir>, fonts, providers
    (store)/            Header + Footer layout, home, design-system
    admin/              placeholder
  components/ui/        Button, Input, Textarea, Select, Card, Badge, Modal, Toast
  components/layout/    Header, Footer, MobileNav, LanguageSwitcher
  i18n/                 routing, request config, navigation helpers
  lib/                  mongodb.ts, fonts.ts, cn.ts
  messages/             ar.json, en.json
  models/               Mongoose models (later phases)
  proxy.ts              next-intl locale routing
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
