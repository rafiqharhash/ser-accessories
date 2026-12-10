import { z } from "zod";

/** One password policy for admins and customers. Messages are error codes the UI translates. */
export const strongPasswordSchema = z
  .string()
  .min(8, "PASSWORD_TOO_SHORT")
  .max(128, "PASSWORD_TOO_LONG")
  .refine((v) => /[A-Z]/.test(v) && /[a-z]/.test(v) && /\d/.test(v), "PASSWORD_WEAK");
