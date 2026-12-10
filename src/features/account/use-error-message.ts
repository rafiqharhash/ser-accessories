"use client";

import { useTranslations } from "next-intl";

const KNOWN = [
  "INVALID_CREDENTIALS",
  "EMAIL_NOT_VERIFIED",
  "EMAIL_INVALID",
  "NAME_TOO_SHORT",
  "PASSWORD_REQUIRED",
  "PASSWORD_TOO_SHORT",
  "PASSWORD_TOO_LONG",
  "PASSWORD_WEAK",
  "PASSWORD_MISMATCH",
  "CURRENT_PASSWORD_INVALID",
  "PASSWORD_SAME_AS_CURRENT",
  "TOKEN_INVALID",
  "EMAIL_SEND_FAILED",
  "RATE_LIMITED",
  "NETWORK",
] as const;

type Known = (typeof KNOWN)[number];

/** Turns an API or validation code into a sentence in the current language. */
export function useErrorMessage() {
  const t = useTranslations("Account.errors");
  return (code: string | undefined): string =>
    code && (KNOWN as readonly string[]).includes(code) ? t(code as Known) : t("GENERIC");
}
