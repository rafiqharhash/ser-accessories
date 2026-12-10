"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Input } from "@/components/ui";
import { registerSchema } from "@/shared/schemas/account";
import { callAccountApi } from "../api";
import { useErrorMessage } from "../use-error-message";
import { FormAlert } from "./AuthCard";
import { PasswordInput } from "./PasswordInput";
import { ResendVerification } from "./ResendVerification";

type Field = "name" | "email" | "password";

export function RegisterForm() {
  const t = useTranslations("Account");
  const locale = useLocale();
  const message = useErrorMessage();
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [formError, setFormError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string>();

  const set = (field: Field) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(undefined);

    const parsed = registerSchema.safeParse({ ...values, locale });
    if (!parsed.success) {
      const next: Partial<Record<Field, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as Field;
        next[field] ??= message(issue.message);
      }
      setErrors(next);
      return;
    }

    setSubmitting(true);
    const result = await callAccountApi("register", parsed.data);
    setSubmitting(false);

    if (result.ok) setSentTo(parsed.data.email);
    else setFormError(message(result.code));
  }

  if (sentTo) {
    return (
      <div className="flex flex-col gap-4">
        <FormAlert tone="success">
          <p className="font-medium">{t("checkInboxTitle")}</p>
          <p className="mt-1">{t("checkInboxText", { email: sentTo })}</p>
        </FormAlert>
        <p className="text-small text-umber">{t("noEmail")}</p>
        <ResendVerification email={sentTo} />
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      {formError && <FormAlert>{formError}</FormAlert>}
      <Input
        name="name"
        autoComplete="name"
        label={t("name")}
        value={values.name}
        onChange={set("name")}
        error={errors.name}
        required
      />
      <Input
        type="email"
        name="email"
        autoComplete="email"
        dir="ltr"
        className="text-start"
        label={t("email")}
        hint={t("emailHint")}
        value={values.email}
        onChange={set("email")}
        error={errors.email}
        required
      />
      <PasswordInput
        name="password"
        autoComplete="new-password"
        label={t("password")}
        hint={t("passwordHint")}
        value={values.password}
        onChange={set("password")}
        error={errors.password}
        required
      />
      <Button type="submit" size="lg" disabled={submitting}>
        {submitting ? t("creating") : t("createAccount")}
      </Button>
    </form>
  );
}
