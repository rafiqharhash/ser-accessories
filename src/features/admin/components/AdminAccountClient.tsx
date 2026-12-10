"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Input,
  useToast,
} from "@/components/ui";
import { useRouter } from "@/i18n/navigation";
import type { AuthenticatedAdmin } from "@/server/auth/admin/guard";
import { changePasswordSchema } from "@/shared/schemas/admin-catalog";

export function AdminAccountClient({ admin }: { admin: AuthenticatedAdmin }) {
  const t = useTranslations("Admin.account");
  const tRoles = useTranslations("Admin.roles");
  const router = useRouter();
  const { toast } = useToast();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string>();

  function mapError(code: string | undefined): string {
    switch (code) {
      case "CURRENT_PASSWORD_INVALID":
      case "PASSWORD_SAME_AS_CURRENT":
      case "PASSWORD_MISMATCH":
      case "PASSWORD_TOO_SHORT":
      case "PASSWORD_WEAK":
        return t(`errors.${code}`);
      default:
        return t("errors.GENERIC");
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);

    if (newPassword !== confirmPassword) {
      setError(t("errors.PASSWORD_MISMATCH"));
      return;
    }

    const parsed = changePasswordSchema.safeParse({
      currentPassword,
      newPassword,
    });
    if (!parsed.success) {
      setError(mapError(parsed.error.issues[0]?.message));
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/account/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const json = (await res.json()) as { error?: { code?: string } };
      if (!res.ok) {
        setError(mapError(json.error?.code));
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast(t("savedToast"), "success");
      router.refresh();
    } catch {
      setError(t("errors.GENERIC"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <header>
        <p className="mb-2 type-eyebrow">{t("eyebrow")}</p>
        <h1 className="text-section font-bold">{t("title")}</h1>
        <p className="mt-1 text-base text-espresso/70">{t("subtitle")}</p>
      </header>

      {admin.mustChangePassword && (
        <p
          role="status"
          className="rounded-lg border border-amber-400/50 bg-amber-400/10 px-4 py-3 text-sm text-amber-900"
        >
          {t("mustChangeNotice")}
        </p>
      )}

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>{t("profileCard")}</CardTitle>
          <Badge variant="gold">{tRoles(admin.role)}</Badge>
        </CardHeader>
        <CardBody className="space-y-1 pb-6 text-sm">
          <p className="text-base text-espresso">{admin.name}</p>
          <p dir="ltr" className="text-start text-umber">
            @{admin.username}
            {admin.email ? ` · ${admin.email}` : ""}
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("passwordCard")}</CardTitle>
          <p className="mt-1 text-small text-umber">{t("policyHint")}</p>
        </CardHeader>
        <CardBody className="pb-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <p
                role="alert"
                className="rounded-lg border border-red-400/50 bg-red-400/10 px-3 py-2 text-small text-red-800"
              >
                {error}
              </p>
            )}

            <Input
              type="password"
              autoComplete="current-password"
              label={t("currentPassword")}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <Input
              type="password"
              autoComplete="new-password"
              label={t("newPassword")}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <Input
              type="password"
              autoComplete="new-password"
              label={t("confirmPassword")}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />

            <Button type="submit" disabled={saving}>
              {saving ? t("saving") : t("save")}
            </Button>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
