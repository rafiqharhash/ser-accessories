import bcrypt from "bcryptjs";
import type { Types } from "mongoose";
import type { Locale } from "@/i18n/routing";
import { connectDB } from "@/server/db/connection";
import { AuthTokenModel } from "@/server/db/models/AuthToken";
import { CustomerModel, type CustomerDoc } from "@/server/db/models/Customer";
import { OrderModel, type OrderDoc, type OrderStatus } from "@/server/db/models/Order";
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
export async function registerCustomer(input: RegisterInput): Promise<void> {
  await connectDB();
  const existing = await CustomerModel.findOne({ email: input.email })
    .lean<CustomerDoc | null>()
    .exec();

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
  const customer = await CustomerModel.findOneAndUpdate(
    { email: input.email },
    { $set: { name: input.name, passwordHash, locale: input.locale } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  )
    .lean<CustomerDoc>()
    .exec();

  try {
    await sendVerification(customer);
  } catch {
    throw new AppError("EMAIL_SEND_FAILED", 502);
  }
}

/** Confirms the address. Returns the customer id so the caller can sign them in. */
export async function verifyCustomerEmail(token: string): Promise<string> {
  await connectDB();
  const customerId = await consumeToken(token, "verify-email");
  if (!customerId) throw new AppError("TOKEN_INVALID", 400);

  const updated = await CustomerModel.findOneAndUpdate(
    { _id: customerId },
    [{ $set: { emailVerifiedAt: { $ifNull: ["$emailVerifiedAt", "$$NOW"] } } }],
    { returnDocument: "after", updatePipeline: true },
  )
    .lean<CustomerDoc | null>()
    .exec();
  if (!updated) throw new AppError("TOKEN_INVALID", 400);
  return updated._id.toString();
}

export async function resendVerification(input: EmailRequestInput): Promise<void> {
  await connectDB();
  const customer = await CustomerModel.findOne({ email: input.email })
    .lean<CustomerDoc | null>()
    .exec();
  if (!customer || customer.emailVerifiedAt) return;
  await sendVerification(customer).catch((error) =>
    logError("resendVerification", error),
  );
}

/** Checks the password. Unverified accounts are told to confirm their email first. */
export async function signInCustomer(input: SignInInput): Promise<string> {
  await connectDB();
  const customer = await CustomerModel.findOne({ email: input.email })
    .lean<CustomerDoc | null>()
    .exec();
  const valid = await bcrypt.compare(
    input.password,
    customer?.passwordHash ?? DUMMY_HASH,
  );

  if (!customer || !valid) throw new AppError("INVALID_CREDENTIALS", 401);
  if (!customer.emailVerifiedAt) throw new AppError("EMAIL_NOT_VERIFIED", 403);

  await CustomerModel.updateOne(
    { _id: customer._id },
    { $set: { lastLoginAt: new Date() } },
  ).exec();
  return customer._id.toString();
}

export async function requestPasswordReset(input: EmailRequestInput): Promise<void> {
  await connectDB();
  const customer = await CustomerModel.findOne({ email: input.email })
    .lean<CustomerDoc | null>()
    .exec();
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
  await connectDB();
  const customerId = await consumeToken(input.token, "reset-password");
  if (!customerId) throw new AppError("TOKEN_INVALID", 400);

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const now = new Date();
  const updated = await CustomerModel.findOneAndUpdate(
    { _id: customerId },
    [
      {
        $set: {
          // $literal: bcrypt hashes start with "$", which a pipeline would read as a field path.
          passwordHash: { $literal: passwordHash },
          passwordChangedAt: now,
          emailVerifiedAt: { $ifNull: ["$emailVerifiedAt", now] },
        },
      },
    ],
    { returnDocument: "after", updatePipeline: true },
  )
    .lean<CustomerDoc | null>()
    .exec();
  if (!updated) throw new AppError("TOKEN_INVALID", 400);

  await AuthTokenModel.deleteMany({ customerId, purpose: "reset-password" }).exec();
  return updated._id.toString();
}

export async function updateCustomerProfile(
  customerId: string,
  input: UpdateProfileInput,
) {
  await connectDB();
  await CustomerModel.updateOne(
    { _id: customerId },
    { $set: { name: input.name, ...(input.locale ? { locale: input.locale } : {}) } },
  ).exec();
}

export async function changeCustomerPassword(
  customerId: string,
  input: ChangeCustomerPasswordInput,
): Promise<void> {
  await connectDB();
  const customer = await CustomerModel.findById(customerId)
    .lean<CustomerDoc | null>()
    .exec();
  if (!customer) throw new AppError("UNAUTHORIZED", 401);
  if (!(await bcrypt.compare(input.currentPassword, customer.passwordHash))) {
    throw new AppError("CURRENT_PASSWORD_INVALID", 400);
  }
  if (await bcrypt.compare(input.newPassword, customer.passwordHash)) {
    throw new AppError("PASSWORD_SAME_AS_CURRENT", 400);
  }
  await CustomerModel.updateOne(
    { _id: customer._id },
    {
      $set: {
        passwordHash: await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS),
        passwordChangedAt: new Date(),
      },
    },
  ).exec();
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
  await connectDB();
  const orders = await OrderModel.find({
    $or: [
      { customerId: customer.id as unknown as Types.ObjectId },
      { "customer.email": customer.email },
    ],
  })
    .select({ orderNumber: 1, status: 1, total: 1, items: 1, createdAt: 1 })
    .sort({ createdAt: -1 })
    .limit(50)
    .lean<OrderDoc[]>()
    .exec();

  return orders.map((order) => ({
    orderNumber: order.orderNumber,
    token: signOrderToken(order.orderNumber),
    status: order.status,
    total: order.total,
    itemCount: order.items.reduce((sum, item) => sum + item.quantity, 0),
    createdAt: new Date(order.createdAt).toISOString(),
  }));
}
