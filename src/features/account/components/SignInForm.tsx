"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button, Input } from "@/components/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { signInSchema } from "@/shared/schemas/account";
import { callAccountApi, safeNextPath } from "../api";
import { useErrorMessage } from "../use-error-message";
import { FormAlert } from "./AuthCard";
import { PasswordInput } from "./PasswordInput";
import { ResendVerification } from "./ResendVerification";

export function SignInForm({ next }: { next?: string }) {
  const t = useTranslations("Account");
  const message = useErrorMessage();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [unverified, setUnverified] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    setUnverified(false);

    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(message(parsed.error.issues[0]?.message));
      return;
    }

    setSubmitting(true);
    const result = await callAccountApi("sign-in", parsed.data);
    setSubmitting(false);

    if (result.ok) {
      router.replace(safeNextPath(next));
      router.refresh();
      return;
    }
    if (result.code === "EMAIL_NOT_VERIFIED") setUnverified(true);
    setError(message(result.code));
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      {error && (
        <FormAlert>
          <p>{error}</p>
          {unverified && (
            <div className="mt-3">
              <ResendVerification email={email.trim().toLowerCase()} />
            </div>
          )}
        </FormAlert>
      )}
      <Input
        type="email"
        name="email"
        autoComplete="email"
        dir="ltr"
        className="text-start"
        label={t("email")}
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
      />
      <div className="flex flex-col gap-2">
        <PasswordInput
          name="password"
          autoComplete="current-password"
          label={t("password")}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <Link
          href="/account/forgot-password"
          className="self-end rounded text-small font-medium underline-offset-4 hover:text-gold-deep hover:underline"
        >
          {t("forgotLink")}
        </Link>
      </div>
      <Button type="submit" size="lg" disabled={submitting}>
        {submitting ? t("signingIn") : t("signIn")}
      </Button>
    </form>
  );
}
