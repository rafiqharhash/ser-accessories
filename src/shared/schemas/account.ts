import { z } from "zod";
import { strongPasswordSchema } from "./password";

/** Validation shared by the account forms (browser) and the account API (server). */

const email = z.string().trim().toLowerCase().email("EMAIL_INVALID").max(254);
const locale = z.enum(["ar", "en"]).default("ar");
/** Tokens are 32 random bytes in base64url (43 characters). */
const token = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{43}$/, "TOKEN_INVALID");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "NAME_TOO_SHORT").max(100),
  email,
  password: strongPasswordSchema,
  locale,
});

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "PASSWORD_REQUIRED").max(200),
});

export const emailRequestSchema = z.object({ email, locale });

export const verifyEmailSchema = z.object({ token });

export const resetPasswordSchema = z.object({ token, password: strongPasswordSchema });

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, "NAME_TOO_SHORT").max(100),
  locale: z.enum(["ar", "en"]).optional(),
});

export const changeCustomerPasswordSchema = z.object({
  currentPassword: z.string().min(1, "PASSWORD_REQUIRED").max(200),
  newPassword: strongPasswordSchema,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
export type EmailRequestInput = z.infer<typeof emailRequestSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type ChangeCustomerPasswordInput = z.infer<typeof changeCustomerPasswordSchema>;
