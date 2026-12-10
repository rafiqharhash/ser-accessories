"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button, Input, useToast } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import { updateProfileSchema } from "@/shared/schemas/account";
import { callAccountApi } from "../api";
import { useErrorMessage } from "../use-error-message";

export function ProfileForm({
  name: initialName,
  email,
}: {
  name: string;
  email: string;
}) {
  const t = useTranslations("Account");
  const message = useErrorMessage();
  const router = useRouter();
  const { toast } = useToast();
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = updateProfileSchema.safeParse({ name });
    if (!parsed.success) {
      setError(message(parsed.error.issues[0]?.message));
      return;
    }
    setSaving(true);
    const result = await callAccountApi("profile", parsed.data, "PATCH");
    setSaving(false);
    if (result.ok) {
      toast(t("profileSaved"), "success");
      router.refresh();
    } else {
      setError(message(result.code));
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Input
        name="name"
        autoComplete="name"
        label={t("name")}
        value={name}
        onChange={(e) => {
          setName(e.target.value);
          setError(undefined);
        }}
        error={error}
      />
      <Input
        type="email"
        dir="ltr"
        className="text-start"
        label={t("email")}
        value={email}
        readOnly
        disabled
      />
      <div>
        <Button type="submit" disabled={saving || name.trim() === initialName}>
          {saving ? t("saving") : t("saveProfile")}
        </Button>
      </div>
    </form>
  );
}
