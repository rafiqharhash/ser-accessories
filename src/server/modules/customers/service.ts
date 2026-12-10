import bcrypt from "bcryptjs";
import type { Locale } from "@/i18n/routing";
import { getDb } from "@/server/db/connection";
import { isUniqueViolation } from "@/server/db/errors";
import { newId } from "@/server/db/ids";
import { toCustomerDoc, type CustomerDoc } from "@/server/db/models/Customer";
import type { OrderStatus } from "@/server/db/models/Order";
import { sendEmail } from "@/server/email/mailer";
import {
  existingAccountEmail,
  passwordResetEmail,
  verificationEmail,
} from "@/server/email/templates";
import { AppError } from "@/server/errors";
import { logError } from "@/server/logger";
import { signOrderToken } from "@/server/modules/orders/token";
import { buildAbsoluteUrl } from "@/server/seo";
import type {
  ChangeCustomerPasswordInput,
  EmailRequestInput,
  RegisterInput,
  ResetPasswordInput,
  SignInInput,
  UpdateProfileInput,
} from "@/shared/schemas/account";
import { consumeToken, issueToken } from "./tokens";

const BCRYPT_ROUNDS = 12;
const VERIFY_TTL_HOURS = 24;
const RESET_TTL_MINUTES = 60;
// Compared against when the email is unknown, so response time does not reveal accounts.
const DUMMY_HASH = "$2b$12$CwTycUXWue0Thq9StjUM0uJ8uY5X5bE7n4wQ5c2m6H8mZ3iE9h5bK";

async function sendVerification(
  customer: Pick<CustomerDoc, "_id" | "email" | "name" | "locale">,
) {
  const raw = await issueToken(
    customer._id,
    "verify-email",
    VERIFY_TTL_HOURS * 3600 * 1000,
  );
  const url = buildAbsoluteUrl(`/${customer.locale}/account/verify?token=${raw}`);
  await sendEmail(
    await verificationEmail({
      locale: customer.locale,
      to: customer.email,
      name: customer.name,
      url,
      hours: VERIFY_TTL_HOURS,
    }),
  );
}

/**
 * Creates the account (unverified) and emails a confirmation link.
 * The answer is the same whether or not the address was already registered,
 * so the form cannot be used to discover who has an account.
 */
async function findCustomerByEmail(email: string): Promise<CustomerDoc | null> {
  const row = await getDb().customer.findUnique({ where: { email } });
  return row ? toCustomerDoc(row) : null;
}

async function findCustomerById(id: string): Promise<CustomerDoc | null> {
  const row = await getDb().customer.findUnique({ where: { id } });
  return row ? toCustomerDoc(row) : null;
}

export async function registerCustomer(input: RegisterInput): Promise<void> {
  const existing = await findCustomerByEmail(input.email);

  if (existing?.emailVerifiedAt) {
    await sendEmail(
      await existingAccountEmail({
        locale: existing.locale,
        to: existing.email,
        name: existing.name,
        signInUrl: buildAbsoluteUrl(`/${existing.locale}/account/sign-in`),
      }),
    ).catch((error) => logError("registerCustomer.existing", error));
    return;
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  // An unverified account belongs to whoever confirms the inbox, so the latest
  // registration replaces the name and password of an earlier unconfirmed one.
  const fields = { name: input.name, passwordHash, locale: input.locale };
  const upsert = () =>
    getDb().customer.upsert({
      where: { email: input.email },
      update: fields,
      create: { id: newId(), email: input.email, ...fields },
    });
  let row;
  try {
    row = await upsert();
  } catch (error) {
    // Two registrations for the same new address at once: the second one updates.
    if (!isUniqueViolation(error)) throw error;
    row = await upsert();
  }
  const customer = toCustomerDoc(row);

  try {
    await sendVerification(customer);
  } catch {
    throw new AppError("EMAIL_SEND_FAILED", 502);
  }
}

/** Confirms the address. Returns the customer id so the caller can sign them in. */
export async function verifyCustomerEmail(token: string): Promise<string> {
  const customerId = await consumeToken(token, "verify-email");
  if (!customerId) throw new AppError("TOKEN_INVALID", 400);

  // Keeps the first verification time if the address was already confirmed.
  await getDb().customer.updateMany({
    where: { id: customerId, emailVerifiedAt: null },
    data: { emailVerifiedAt: new Date() },
  });
  const updated = await findCustomerById(customerId);
  if (!updated) throw new AppError("TOKEN_INVALID", 400);
  return updated._id;
}

export async function resendVerification(input: EmailRequestInput): Promise<void> {
  const customer = await findCustomerByEmail(input.email);
  if (!customer || customer.emailVerifiedAt) return;
  await sendVerification(customer).catch((error) =>
    logError("resendVerification", error),
  );
}

/** Checks the password. Unverified accounts are told to confirm their email first. */
export async function signInCustomer(input: SignInInput): Promise<string> {
  const customer = await findCustomerByEmail(input.email);
  const valid = await bcrypt.compare(
    input.password,
    customer?.passwordHash ?? DUMMY_HASH,
  );

  if (!customer || !valid) throw new AppError("INVALID_CREDENTIALS", 401);
  if (!customer.emailVerifiedAt) throw new AppError("EMAIL_NOT_VERIFIED", 403);

  await getDb().customer.update({
    where: { id: customer._id },
    data: { lastLoginAt: new Date() },
  });
  return customer._id;
}

export async function requestPasswordReset(input: EmailRequestInput): Promise<void> {
  const customer = await findCustomerByEmail(input.email);
  if (!customer) return;

  try {
    const raw = await issueToken(
      customer._id,
      "reset-password",
      RESET_TTL_MINUTES * 60 * 1000,
    );
    const locale: Locale = input.locale ?? customer.locale;
    await sendEmail(
      await passwordResetEmail({
        locale,
        to: customer.email,
        name: customer.name,
        url: buildAbsoluteUrl(`/${locale}/account/reset-password?token=${raw}`),
        minutes: RESET_TTL_MINUTES,
      }),
    );
  } catch (error) {
    logError("requestPasswordReset", error);
  }
}

/** Sets a new password from an emailed link. Proves the inbox, so the email counts as verified. */
export async function resetCustomerPassword(input: ResetPasswordInput): Promise<string> {
  const customerId = await consumeToken(input.token, "reset-password");
  if (!customerId) throw new AppError("TOKEN_INVALID", 400);

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const now = new Date();
  const db = getDb();
  const changed = await db.customer.updateMany({
    where: { id: customerId },
    data: { passwordHash, passwordChangedAt: now },
  });
  if (changed.count === 0) throw new AppError("TOKEN_INVALID", 400);
  // Keeps the first verification time if the address was already confirmed.
  await db.customer.updateMany({
    where: { id: customerId, emailVerifiedAt: null },
    data: { emailVerifiedAt: now },
  });

  await db.authToken.deleteMany({ where: { customerId, purpose: "reset-password" } });
  return customerId;
}

export async function updateCustomerProfile(
  customerId: string,
  input: UpdateProfileInput,
) {
  await getDb().customer.updateMany({
    where: { id: customerId },
    data: { name: input.name, ...(input.locale ? { locale: input.locale } : {}) },
  });
}

export async function changeCustomerPassword(
  customerId: string,
  input: ChangeCustomerPasswordInput,
): Promise<void> {
  const customer = await findCustomerById(customerId);
  if (!customer) throw new AppError("UNAUTHORIZED", 401);
  if (!(await bcrypt.compare(input.currentPassword, customer.passwordHash))) {
    throw new AppError("CURRENT_PASSWORD_INVALID", 400);
  }
  if (await bcrypt.compare(input.newPassword, customer.passwordHash)) {
    throw new AppError("PASSWORD_SAME_AS_CURRENT", 400);
  }
  await getDb().customer.update({
    where: { id: customer._id },
    data: {
      passwordHash: await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS),
      passwordChangedAt: new Date(),
    },
  });
}

export interface CustomerOrderSummaryDTO {
  orderNumber: string;
  /** Signed token that opens the public order page. */
  token: string;
  status: OrderStatus;
  total: number;
  itemCount: number;
  createdAt: string;
}

/** Orders placed while signed in, plus guest orders made with the same (verified) email. */
export async function listCustomerOrders(customer: {
  id: string;
  email: string;
}): Promise<CustomerOrderSummaryDTO[]> {
  const orders = await getDb().order.findMany({
    where: { OR: [{ customerId: customer.id }, { customerEmail: customer.email }] },
    select: {
      orderNumber: true,
      status: true,
      total: true,
      createdAt: true,
      items: { select: { quantity: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return orders.map((order) => ({
    orderNumber: order.orderNumber,
    token: signOrderToken(order.orderNumber),
    status: order.status,
    total: order.total,
    itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
    createdAt: order.createdAt.toISOString(),
  }));
}
