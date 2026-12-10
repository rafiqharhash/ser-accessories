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

## Deploying on Vercel

The app deploys to Vercel as a standard Next.js project (`vercel.json` is included).

1. **Database:** create a MySQL 8 database that Vercel can reach over the internet, for example
   Aiven, TiDB Cloud, Railway, DigitalOcean or Amazon RDS (publicly accessible). Use TLS
   (add `?ssl=true` to `DATABASE_URL` if your provider requires it). Each serverless instance
   opens at most 5 connections (`connectionLimit`, override in the URL).
2. **Import the repository** in Vercel. Framework preset: Next.js. Node.js version: 22.x
   (Project Settings -> General). If the repository root is the parent folder, set
   **Root Directory** to `ser-accessories`.
3. **Environment variables** (Project Settings -> Environment Variables, Production and Preview):
   - `DATABASE_URL` — `mysql://user:password@host:3306/database`
   - `AUTH_SECRET`, `ORDER_TOKEN_SECRET`, `CRON_SECRET` — 32+ random characters each, all different
   - `NEXT_PUBLIC_SITE_URL` — e.g. `https://your-domain.com` (no trailing slash)
   - `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` — the private bucket
     for receipts and images, and an IAM user's access key limited to that bucket
     (Vercel reserves `AWS_*` names, so the app reads `S3_*`)
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`
   - `TRUSTED_PROXY_HOPS=1` (Vercel sets `x-forwarded-for` to the client IP)
4. **Deploy.** The build runs `npm run vercel-build`: it generates the Prisma client, applies
   pending migrations (`prisma migrate deploy`) and builds Next.js.
5. **Seed once** from your machine against the production database:
   `DATABASE_URL=... npm run seed`, then sign in at `/ar/admin/login` as `admin` / `123` and
   choose a new password right away.
6. **S3 CORS:** allow `POST` with `AllowedHeaders: ["*"]` from your Vercel domains
   (`https://<project>.vercel.app` and your custom domain).

Notes:

- **Cron:** `vercel.json` schedules `GET /api/cron/expire-orders` once a day (Vercel sends
  `Authorization: Bearer <CRON_SECRET>`). Pending orders are also expired when an admin opens
  the dashboard (at most every 10 minutes). On a Pro plan you can make the schedule hourly
  (`0 * * * *`).
- Every route runs on the Node.js runtime; nothing uses the Edge runtime.
- `amplify.yml` is only used by AWS Amplify and can be deleted if you do not deploy there.

## Production checklist

- **Required environment variables (runtime & build):**
  - `DATABASE_URL` — MySQL 8 / MariaDB 10.6+ connection string. Tables come from `prisma migrate deploy`. Expired rate limit and email token rows are purged by the order expiry job (MySQL has no TTL index).
  - `AUTH_SECRET` — Random **32+ character** secret.
  - `ORDER_TOKEN_SECRET` — Random **32+ character** secret (different from `AUTH_SECRET`).
  - `CRON_SECRET` — Random **32+ character** secret used in the `x-cron-secret` (or `Authorization: Bearer`) header for `/api/cron/expire-orders` (Vercel Cron sends it automatically).
  - `NEXT_PUBLIC_SITE_URL` — Canonical HTTPS URL of the storefront (no trailing slash), required in production for metadata, canonical links, sitemap, and `robots.txt`.
  - `S3_REGION` — Set at **both build time** (embedded in `Content-Security-Policy` headers in `next.config.ts`) and **runtime** (AWS SDK S3 client). Use `S3_REGION`, not `AWS_REGION` (`AWS_REGION` only acts as a local-dev fallback).
  - `S3_BUCKET` — Private S3 bucket name (`Block All Public Access` enabled, CORS allowing `POST` from `NEXT_PUBLIC_SITE_URL`).
  - `ALLOW_TEST_DATA_RESET` — Keep `false` or unset in production (`src/server/config/env.ts` fails startup if `"true"` when `NODE_ENV=production`).
  - `TRUSTED_PROXY_HOPS` — Integer count (`1–10`, default `1`) of trusted reverse proxies/CDNs in front of the app (`getClientIp` selects the entry `TRUSTED_PROXY_HOPS` positions from the end of `x-forwarded-for`).
  - `ALLOW_DIAGNOSTICS` / `ALLOW_PROD_DIAGNOSTICS` — Keep `false` (or unset) in production (`src/server/config/env.ts` fails startup if `ALLOW_DIAGNOSTICS=true` in production unless `ALLOW_PROD_DIAGNOSTICS=true` is also explicitly set). Only enable both temporarily to hit `GET /api/admin/diagnostics/ip` as owner once in production to confirm `TRUSTED_PROXY_HOPS`, then set both back to `false`.
  - `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` — required on Vercel. Leave them unset only on hosting with an IAM role (for example AWS Amplify).
- **IAM permissions for that access key (or role):**
  - `s3:ListBucket` on `arn:aws:s3:::<S3_BUCKET>`
  - `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` on `arn:aws:s3:::<S3_BUCKET>/*`
- **Content Security Policy notes:**
  - `next.config.ts` sets strict `CSP`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and production `Strict-Transport-Security`.
  - `'unsafe-inline'` is retained in `script-src` and `style-src` because CSP is configured statically in `next.config.ts` (without per-request nonces), which Next.js App Router requires for inline RSC hydration/JSON-LD scripts and React/Next.js inline `style` attributes.
- **Initial owner seed & cron setup:**
  - Run `npm run seed` once against the production DB, then sign in at `/ar/admin/login` as `admin` / `123` straight away: the account stays locked to the password page until you choose a new password.
  - On Vercel the cron in `vercel.json` is enough. Elsewhere, call `POST https://<domain>/api/cron/expire-orders` hourly with `x-cron-secret: <CRON_SECRET>`.
  - Configure health checks against `GET /api/health` (returns `{ "ok": true }` on HTTP 200).
