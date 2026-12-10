"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button, useToast } from "@/components/ui";
import { changeCustomerPasswordSchema } from "@/shared/schemas/account";
import { callAccountApi } from "../api";
import { useErrorMessage } from "../use-error-message";
import { PasswordInput } from "./PasswordInput";

export function ChangePasswordForm() {
  const t = useTranslations("Account");
  const message = useErrorMessage();
  const { toast } = useToast();
  const [values, setValues] = useState({
    currentPassword: "",
    newPassword: "",
    confirm: "",
  });
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (values.newPassword !== values.confirm) {
      setError(message("PASSWORD_MISMATCH"));
      return;
    }
    const parsed = changeCustomerPasswordSchema.safeParse(values);
    if (!parsed.success) {
      setError(message(parsed.error.issues[0]?.message));
      return;
    }
    setSaving(true);
    const result = await callAccountApi("password", parsed.data);
    setSaving(false);
    if (result.ok) {
      setValues({ currentPassword: "", newPassword: "", confirm: "" });
      toast(t("passwordSaved"), "success");
    } else {
      setError(message(result.code));
    }
  }

  const set =
    (field: keyof typeof values) => (e: React.ChangeEvent<HTMLInputElement>) => {
      setValues((v) => ({ ...v, [field]: e.target.value }));
      setError(undefined);
    };

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <PasswordInput
        autoComplete="current-password"
        label={t("currentPassword")}
        value={values.currentPassword}
        onChange={set("currentPassword")}
      />
      <PasswordInput
        autoComplete="new-password"
        label={t("newPassword")}
        hint={t("passwordHint")}
        value={values.newPassword}
        onChange={set("newPassword")}
        error={error}
      />
      <PasswordInput
        autoComplete="new-password"
        label={t("confirmPassword")}
        value={values.confirm}
        onChange={set("confirm")}
      />
      <div>
        <Button type="submit" disabled={saving}>
          {saving ? t("saving") : t("changePassword")}
        </Button>
      </div>
    </form>
  );
}
