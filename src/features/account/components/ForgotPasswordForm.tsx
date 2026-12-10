"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Input } from "@/components/ui";
import { emailRequestSchema } from "@/shared/schemas/account";
import { callAccountApi } from "../api";
import { useErrorMessage } from "../use-error-message";
import { FormAlert } from "./AuthCard";

export function ForgotPasswordForm() {
  const t = useTranslations("Account");
  const locale = useLocale();
  const message = useErrorMessage();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = emailRequestSchema.safeParse({ email, locale });
    if (!parsed.success) {
      setError(message(parsed.error.issues[0]?.message));
      return;
    }
    setSubmitting(true);
    const result = await callAccountApi("forgot-password", parsed.data);
    setSubmitting(false);
    if (result.ok) setSent(true);
    else setError(message(result.code));
  }

  if (sent) {
    return (
      <FormAlert tone="success">
        <p className="font-medium">{t("resetSentTitle")}</p>
        <p className="mt-1">
          {t("resetSentText", { email: email.trim().toLowerCase() })}
        </p>
      </FormAlert>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <Input
        type="email"
        name="email"
        autoComplete="email"
        dir="ltr"
        className="text-start"
        label={t("email")}
        value={email}
        onChange={(e) => {
          setEmail(e.target.value);
          setError(undefined);
        }}
        error={error}
        required
      />
      <Button type="submit" size="lg" disabled={submitting}>
        {submitting ? t("sending") : t("sendResetLink")}
      </Button>
    </form>
  );
}
