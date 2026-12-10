/**
 * Offline checks for the authentication building blocks (no database needed):
 *   - verification / reset emails render in both languages and go out over SMTP
 *   - admin and customer session tokens verify, and cannot be swapped or tampered with
 *   - password, username and token validation rules
 *
 * Run: npx tsx scripts/verify-auth.ts
 * Set SMTP_TEST_PORT to an SMTP catcher (e.g. MailHog / smtp4dev) to also check delivery;
 * without it, emails are printed to the console instead.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

process.env.DATABASE_URL ??= "mysql://root:password@127.0.0.1:3306/ser-test";
process.env.AUTH_SECRET ??= "test-auth-secret-0123456789abcdef";
process.env.ORDER_TOKEN_SECRET ??= "test-order-secret-0123456789abcdef";
process.env.S3_REGION ??= "eu-central-1";
process.env.S3_BUCKET ??= "test-bucket";
process.env.NEXT_PUBLIC_SITE_URL ??= "http://localhost:3000";
if (process.env.SMTP_TEST_PORT) {
  process.env.SMTP_HOST = "127.0.0.1";
  process.env.SMTP_PORT = process.env.SMTP_TEST_PORT;
  process.env.MAIL_FROM = "Ser Accessories <no-reply@ser.test>";
}

let passed = 0;
async function check(name: string, fn: () => unknown | Promise<unknown>) {
  await fn();
  passed += 1;
  console.log(`ok - ${name}`);
}

async function main() {
  const { verificationEmail, passwordResetEmail, existingAccountEmail } =
    await import("@/server/email/templates");
  const { sendEmail } = await import("@/server/email/mailer");
  const { signAdminToken, verifyAdminToken } = await import("@/server/auth/admin/token");
  const { signCustomerToken, verifyCustomerToken } =
    await import("@/server/auth/customer/token");
  const { strongPasswordSchema } = await import("@/shared/schemas/password");
  const { registerSchema, resetPasswordSchema, signInSchema } =
    await import("@/shared/schemas/account");
  const { createAdminSchema } = await import("@/shared/schemas/admin-catalog");

  const url = "http://localhost:3000/en/account/verify?token=abc";

  await check("verification email (en) has subject, link and LTR layout", async () => {
    const mail = await verificationEmail({
      locale: "en",
      to: "a@b.co",
      name: "Sara",
      url,
      hours: 24,
    });
    assert.equal(mail.subject, "Confirm your email for Ser Accessories");
    assert.ok(mail.html.includes(`href="${url}"`));
    assert.ok(mail.html.includes('dir="ltr"'));
    assert.ok(mail.text.includes(url) && mail.text.includes("Hello Sara,"));
  });

  await check("verification email (ar) is right to left and translated", async () => {
    const mail = await verificationEmail({
      locale: "ar",
      to: "a@b.co",
      name: "سارة",
      url,
      hours: 24,
    });
    assert.ok(mail.html.includes('dir="rtl"'));
    assert.ok(mail.subject.includes("أكّد"));
  });

  await check("user supplied names are HTML escaped", async () => {
    const mail = await passwordResetEmail({
      locale: "en",
      to: "a@b.co",
      name: '<img src=x onerror="alert(1)">',
      url,
      minutes: 60,
    });
    assert.ok(!mail.html.includes("<img src=x"));
    assert.ok(mail.html.includes("&lt;img"));
  });

  await check("emails are delivered over SMTP (or logged in development)", async () => {
    await sendEmail(
      await existingAccountEmail({
        locale: "en",
        to: "sara@example.com",
        name: "Sara",
        signInUrl: url,
      }),
    );
  });

  await check("admin session round trip", async () => {
    const token = await signAdminToken({
      sub: "a1",
      username: "admin",
      name: "Admin",
      role: "owner",
    });
    const session = await verifyAdminToken(token);
    assert.equal(session?.username, "admin");
    assert.equal(session?.role, "owner");
    assert.equal(typeof session?.issuedAt, "number");
  });

  await check("customer session round trip", async () => {
    const claims = await verifyCustomerToken(await signCustomerToken("c1"));
    assert.equal(claims?.sub, "c1");
  });

  await check("admin and customer tokens cannot be swapped", async () => {
    const admin = await signAdminToken({
      sub: "a1",
      username: "admin",
      name: "A",
      role: "owner",
    });
    const customer = await signCustomerToken("c1");
    assert.equal(await verifyCustomerToken(admin), null);
    assert.equal(await verifyAdminToken(customer), null);
  });

  await check("tampered tokens are rejected", async () => {
    const token = await signCustomerToken("c1");
    const [h, p, s] = token.split(".");
    const forged = Buffer.from(
      JSON.stringify({ sub: "someone-else", aud: "ser:customer", iat: 1 }),
    ).toString("base64url");
    assert.equal(await verifyCustomerToken(`${h}.${forged}.${s}`), null);
    assert.equal(await verifyCustomerToken(`${h}.${p}.${s.slice(0, -2)}xx`), null);
  });

  await check("password policy", () => {
    assert.equal(strongPasswordSchema.safeParse("123").success, false);
    assert.equal(strongPasswordSchema.safeParse("alllowercase1").success, false);
    assert.equal(strongPasswordSchema.safeParse("Leather2026").success, true);
  });

  await check("account schemas normalise email and validate tokens", () => {
    const reg = registerSchema.parse({
      name: "Sara",
      email: "  Sara@Example.COM ",
      password: "Leather2026",
    });
    assert.equal(reg.email, "sara@example.com");
    assert.equal(reg.locale, "ar");
    const token = randomBytes(32).toString("base64url");
    assert.equal(
      resetPasswordSchema.safeParse({ token, password: "Leather2026" }).success,
      true,
    );
    assert.equal(
      resetPasswordSchema.safeParse({ token: "short", password: "Leather2026" }).success,
      false,
    );
    assert.equal(signInSchema.safeParse({ email: "x", password: "y" }).success, false);
  });

  await check("admin usernames", () => {
    const base = { name: "Mona", password: "Leather2026" };
    assert.equal(
      createAdminSchema.safeParse({ ...base, username: "Admin" }).data?.username,
      "admin",
    );
    assert.equal(
      createAdminSchema.safeParse({ ...base, username: "a b" }).success,
      false,
    );
    assert.equal(createAdminSchema.safeParse({ ...base, username: "ab" }).success, false);
    const parsed = createAdminSchema.parse({ ...base, username: "mona", email: "" });
    assert.equal(parsed.email, undefined);
    assert.equal(parsed.role, "staff");
  });

  console.log(`\n${passed} checks passed`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
