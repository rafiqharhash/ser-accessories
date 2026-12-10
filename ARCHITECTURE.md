# Architecture

The code is split into layers. Each layer may only depend on the layers below it,
and ESLint (`eslint.config.mjs`) fails the build when UI code imports the server layer.

```
src/
  app/          Routes only: pages, layouts and API handlers. They load data from server/
                and pass it to features/ as props. This is the only place layers meet.
  features/     UI grouped by feature. Receives data as props; talks to the server only
                through fetch() calls to /api/*.
    account/      sign in, register, verify email, reset password, account dashboard
    admin/        admin shell, products and prices, orders, admins, settings, ...
    cart/  checkout/  orders/  product/  shop/
    home/         landing page sections and the 3D card holder (home/studio/)
    site/         header, footer, navigation
  components/ui Design system primitives (Button, Input, Card, Modal, Wordmark, ...)
  client/       Browser-only helpers (cart store, photo store, upload client)
  shared/       Pure code safe on both sides: types, zod schemas, catalog constants,
                formatting. Framework free.
  server/       Everything that touches secrets or the database.
    config/       environment validation (env.ts)
    db/           Prisma client (MySQL), row -> document mappers, ids
    auth/admin/   admin session token, cookie, page/API guards
    auth/customer/customer session token and cookie, getCurrentCustomer()
    email/        SMTP mailer and bilingual email templates
    http/         JSON responses, rate limiting, account route helper
    storage/      S3 presigned uploads and downloads
    modules/      business logic, one folder per domain:
                  catalog, orders, coupons, shipping, banners, settings, admins, customers
    errors.ts     AppError (stable error codes the UI translates)
  i18n/  messages/   next-intl routing and the ar / en copy
  styles/       self-hosted fonts
```

Allowed dependencies:

| From          | May import                                                        |
| ------------- | ----------------------------------------------------------------- |
| `app/`        | everything                                                        |
| `features/`   | `components/`, `client/`, `shared/`, `i18n/`, type-only `server/` |
| `components/` | `shared/`                                                         |
| `client/`     | `shared/`                                                         |
| `shared/`     | nothing app specific (zod only)                                   |
| `server/`     | `shared/`, `i18n/`, `messages/`                                   |

Type-only imports from `server/` (for example a DTO type) are allowed because they are
erased at build time.

## Authentication

Two separate identities, each with its own cookie and JWT audience, so one can never be
replayed as the other.

**Admins** (`ser_admin_session`, audience `ser:admin`, 7 days)

- Sign in with a username (or email) at `/[locale]/admin/login`.
- `npm run seed` creates `admin` / `123` as an owner. Accounts with a temporary password
  are locked to the Account page by the server (`requireAdminApi` / `requireAdminPage`
  answer `PASSWORD_CHANGE_REQUIRED`) until they set a new password.
- Owners manage admins at `/[locale]/admin/team`: create (username, name, optional email,
  role, temporary password), change role, turn access off, set a new temporary password.
  The last active owner cannot be removed, and nobody can demote or disable themselves.
- Changing a password records `passwordChangedAt`; sessions issued earlier stop working.
- Login is rate limited per IP and locked per account after repeated failures.

**Customers** (`ser_customer_session`, audience `ser:customer`, 30 days)

| Step            | Page                             | API                                                        |
| --------------- | -------------------------------- | ---------------------------------------------------------- |
| Register        | `/account/register`              | `POST /api/account/register`                               |
| Verify email    | `/account/verify?token=`         | `POST /api/account/verify`                                 |
| Resend link     | (on register / sign in)          | `POST /api/account/resend-verification`                    |
| Sign in / out   | `/account/sign-in`               | `POST /api/account/sign-in`, `sign-out`                    |
| Forgot password | `/account/forgot-password`       | `POST /api/account/forgot-password`                        |
| Reset password  | `/account/reset-password?token=` | `POST /api/account/reset-password`                         |
| Dashboard       | `/account`                       | `PATCH /api/account/profile`, `POST /api/account/password` |

- Customers cannot sign in until they confirm their email.
- Email links carry 32 random bytes; only a SHA-256 hash is stored (`AuthToken`), tokens
  are single use, expire (24 h verify, 60 min reset); expired rows are purged by the order expiry job.
- Verification is a button press (POST) on the page, not a GET, so mail scanners that
  preview links cannot use the token up.
- Register, resend and forgot-password give the same answer whether or not the email has
  an account, so they cannot be used to find out who is a customer.
- All account APIs check the request Origin (CSRF), are rate limited per IP and per email,
  and validate input with the same zod schemas the forms use.
- Orders placed while signed in store `customerId`; the account page lists those plus
  guest orders made with the same verified email.

## Email

`server/email/mailer.ts` sends over SMTP with Nodemailer (`SMTP_*`, `MAIL_FROM`).
Without `SMTP_HOST` in development, emails are printed to the server log so you can click
the link locally. Templates (`server/email/templates.ts`) are table based HTML plus a plain
text part, in Arabic (right to left) or English, using the copy in `messages/*.json` (`Email`).

## Checks

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint, including the layer rules
npm run verify:auth # offline checks: email templates and SMTP, session tokens, validation
npm run build       # production build (no network needed: fonts are self hosted)
```
