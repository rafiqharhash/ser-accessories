# Ser Accessories (سِر)

Handmade leather goods e-commerce (bags, wallets and accessories) with personalised initials,
in Arabic (default, right to left) and English. Ivory, espresso and gold editorial design,
scroll animations and a 3D card holder preview.

## Stack

- Next.js 16 (App Router) + TypeScript + Tailwind CSS v4
- next-intl: locales `ar` (default, RTL) and `en`, routes `/ar` and `/en`
- MySQL 8 / MariaDB + Prisma ORM, AWS S3 (private bucket, presigned uploads)
- Zod (shared client/server validation), jose (sessions), bcryptjs (passwords)
- Nodemailer (SMTP) for verification and password reset emails
- Three.js for the 3D card holder; self-hosted fonts (Cormorant Garamond, Manrope, Amiri, IBM Plex Sans Arabic)

See **ARCHITECTURE.md** for the folder layers, the authentication design and the email setup.

## Setup

```bash
npm install                  # also generates the Prisma client
cp .env.example .env.local   # fill in DATABASE_URL, AUTH_SECRET, ORDER_TOKEN_SECRET, S3_*, SMTP_*
npm run db:deploy            # create the MySQL tables (prisma/migrations)
npm run seed                 # 12 sample leather products, 27 Egypt governorates, settings, admin
npm run dev
```

Open <http://localhost:3000> (redirects to `/ar`).

### First admin

`npm run seed` creates the owner account **admin** with password **123**
(override with `ADMIN_SEED_USERNAME` / `ADMIN_SEED_PASSWORD`).

1. Sign in at `/ar/admin/login` (or `/en/admin/login`).
2. You are taken to the Account page and must choose a new password; nothing else in the
   admin opens until you do (enforced on the server, not just in the browser).
3. Add more admins under **Admins** (`/admin/team`): username, name, optional email, role
   (Owner = full admin, Staff = day to day) and a temporary password they must change.
4. Edit products, prices, compare-at prices, stock, images and personalisation under **Products**.

### Customer accounts and email

Customers register at `/account/register`, get an email with a confirmation link, and can only
sign in after confirming. Forgot password, change password, profile and order history are at
`/account`. Set the `SMTP_*` variables and `MAIL_FROM` (Gmail with an App Password, Zoho, or any
SMTP provider). In development without `SMTP_HOST`, emails are printed to the terminal.

### Upgrading an existing database

`npm run seed` is idempotent: it only inserts what is missing, and hides products whose category the
store no longer sells (they stay for order history).

### Database schema

The schema lives in `prisma/schema.prisma`. After changing it, run `npm run db:migrate` to create a
migration in `prisma/migrations/`, and commit it. `npm run db:deploy` (also run by `amplify.yml`)
applies pending migrations. `npm run db:studio` opens a table browser.

### Sample content

The 12 products, their prices and the product illustrations in `public/products/` are placeholders.
Replace prices and photos from the admin. The home page images live in `public/images/`.

## Routes

- Storefront: `/[locale]` · `/[locale]/shop` · `/[locale]/shop/bags|wallets|accessories` · `/[locale]/product/[slug]` · `/[locale]/checkout` · `/[locale]/order/[orderNumber]` · `/[locale]/track`
- Account: `/[locale]/account` · `/account/sign-in` · `/account/register` · `/account/verify` · `/account/forgot-password` · `/account/reset-password`
- Admin: `/[locale]/admin/login` · `/[locale]/admin` · `orders` · `products` · `shipping` · `coupons` · `banners` · `settings` (owner) · `team` (owner, "Admins") · `account`
- Account API: `POST /api/account/register|verify|resend-verification|sign-in|sign-out|forgot-password|reset-password|password`, `PATCH /api/account/profile`
- Admin and public APIs: unchanged from the previous version (`/api/admin/*`, `/api/orders`, `/api/products`, ...).

## Scripts

| Script                | Purpose                                                        |
| --------------------- | -------------------------------------------------------------- |
| `npm run dev`         | Dev server                                                     |
| `npm run seed`        | Seed products, zones, settings and the first admin             |
| `npm run db:deploy`   | Apply pending database migrations                              |
| `npm run db:migrate`  | Create a migration after editing `prisma/schema.prisma` (dev)  |
| `npm run db:studio`   | Browse the database tables                                     |
| `npm run build`       | Production build                                               |
| `npm start`           | Serve the production build                                     |
| `npm run lint`        | ESLint (includes the layer boundary rules)                     |
| `npm run typecheck`   | `tsc --noEmit`                                                 |
| `npm run verify:auth` | Offline checks for emails, SMTP, session tokens and validation |
| `npm run format`      | Prettier                                                       |

## Design conventions

- Colour tokens are role based (`canvas`, `surface`, `sunken`, `espresso`, `umber`, `gold`, `gold-deep`, `thread`) in `src/app/globals.css`. Use `gold` for rules and icons, `gold-deep` for small accent text.
- Headings use `font-heading` (Cormorant Garamond / Amiri), body `font-body` (Manrope / IBM Plex Sans Arabic); both switch with the locale.
- Motion: `.enter` (on load), `.reveal` (on scroll), `.reveal-word` (tagline), `.lift` and `.tilt-media` (hover). All use one easing curve and are disabled for reduced motion.
- Use logical utilities (`ms-`, `pe-`, `start-`, `text-start`) so components work right to left.
- No hardcoded UI strings: add keys to both `src/messages/ar.json` and `src/messages/en.json`.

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

- **Build spec (`amplify.yml`):** Configured for Next.js SSR (`preBuild: npm ci`, writes only runtime env vars into `.env.production` via `env | grep`, applies database migrations with `prisma migrate deploy`, runs `npm run build`, outputs `.next`). The build therefore needs network access to the database.
- **Required Amplify environment variable NAMES (configure in Amplify Console -> App settings -> Environment variables):**
  - `DATABASE_URL` (`mysql://user:password@host:3306/database`)
  - `AUTH_SECRET` (`32+` characters)
  - `ORDER_TOKEN_SECRET` (`32+` characters, distinct from `AUTH_SECRET`)
  - `CRON_SECRET` (`32+` characters)
  - `S3_BUCKET`
  - `S3_REGION` (do **not** use `AWS_REGION` — Amplify Hosting reserves/forbids variable names starting with `AWS`)
  - `NEXT_PUBLIC_SITE_URL` (canonical `https://...` URL, no trailing slash)
  - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM` (verification and password reset emails)
  - Optional: `TRUSTED_PROXY_HOPS` (default `1` for CloudFront/Amplify)
  - Do **not** set `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `ALLOW_TEST_DATA_RESET=true`, or `ALLOW_DIAGNOSTICS=true` in production.
- **`.env.production` special-character caveat:** `amplify.yml` copies the runtime env vars into `.env.production` via unquoted `env | grep -e '^NAME='`. URL query characters (`?`, `&`, `=`, `@`, `%`) survive intact, while Next.js's `dotenv`/`dotenv-expand` parser treats `#` as a comment and `$` as variable expansion — URL-encode `#` as `%23` and `$` as `%24` in `DATABASE_URL` passwords and avoid `#`/`$` in secrets.
- **Node 22 setting:** In Amplify Console -> **Build settings -> Build image settings**, select a Node 22 build image (or rely on `.nvmrc` = `22` / `package.json` `engines`).
- **Compute role requirement:** Attach an IAM **SSR Compute Role** in Amplify Hosting -> **App settings -> IAM roles** with access to the private S3 bucket:
  - `s3:ListBucket` on the bucket ARN
  - `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` on the bucket object ARN (`/*`)
- **S3 CORS origins:** In S3 -> **Permissions -> Cross-origin resource sharing (CORS)**, allow `POST` with `AllowedHeaders: ["*"]` from both the Amplify branch domain (`https://<branch>.<appId>.amplifyapp.com`) and your custom production origin(s) (`https://<your-domain>` and `https://www.<your-domain>` if used).
- **MySQL network access:** Amplify SSR compute (and the build) runs on dynamic AWS IPs without a fixed static egress IP unless attached to a VPC NAT gateway. For Amazon RDS, either make the instance publicly accessible with a security group, a strong password and TLS required (`require_secure_transport=ON`, add `?ssl=true` to `DATABASE_URL`), or reach it through a VPC.

## Production checklist

- **Required environment variables (runtime & build):**
  - `DATABASE_URL` — MySQL 8 / MariaDB 10.6+ connection string. Tables come from `prisma migrate deploy`. Expired rate limit and email token rows are purged by the order expiry job (MySQL has no TTL index).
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
  - Run `npm run seed` once against the production DB, then sign in at `/ar/admin/login` as `admin` / `123` straight away: the account stays locked to the password page until you choose a new password.
  - Schedule `POST https://<domain>/api/cron/expire-orders` hourly (e.g., AWS EventBridge Scheduler) sending `x-cron-secret: <CRON_SECRET>`.
  - Configure health checks against `GET /api/health` (returns `{ "ok": true }` on HTTP 200).
