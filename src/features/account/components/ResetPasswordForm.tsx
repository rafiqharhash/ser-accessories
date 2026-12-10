"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button, buttonStyles } from "@/components/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { resetPasswordSchema } from "@/shared/schemas/account";
import { callAccountApi } from "../api";
import { useErrorMessage } from "../use-error-message";
import { FormAlert } from "./AuthCard";
import { PasswordInput } from "./PasswordInput";

export function ResetPasswordForm({ token }: { token?: string }) {
  const t = useTranslations("Account");
  const message = useErrorMessage();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string>();
  const [tokenError, setTokenError] = useState(!token);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (password !== confirm) {
      setError(message("PASSWORD_MISMATCH"));
      return;
    }
    const parsed = resetPasswordSchema.safeParse({ token, password });
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      if (issue?.path[0] === "token") setTokenError(true);
      else setError(message(issue?.message));
      return;
    }
    setSubmitting(true);
    const result = await callAccountApi("reset-password", parsed.data);
    setSubmitting(false);
    if (result.ok) {
      router.replace("/account?reset=1");
      router.refresh();
    } else if (result.code === "TOKEN_INVALID") {
      setTokenError(true);
    } else {
      setError(message(result.code));
    }
  }

  if (tokenError) {
    return (
      <div className="flex flex-col gap-4">
        <FormAlert>{message("TOKEN_INVALID")}</FormAlert>
        <Link href="/account/forgot-password" className={buttonStyles("outline", "md")}>
          {t("requestNewLink")}
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <PasswordInput
        name="password"
        autoComplete="new-password"
        label={t("newPassword")}
        hint={t("passwordHint")}
        value={password}
        onChange={(e) => {
          setPassword(e.target.value);
          setError(undefined);
        }}
        error={error}
        required
      />
      <PasswordInput
        name="confirm"
        autoComplete="new-password"
        label={t("confirmPassword")}
        value={confirm}
        onChange={(e) => setConfirm(e.target.value)}
        required
      />
      <Button type="submit" size="lg" disabled={submitting}>
        {submitting ? t("saving") : t("setNewPassword")}
      </Button>
    </form>
  );
}
