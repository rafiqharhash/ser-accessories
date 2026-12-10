"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button, Input } from "@/components/ui";

export interface AdminLoginFormProps {
  locale: string;
  nextPath?: string;
}

export function AdminLoginForm({ locale, nextPath }: AdminLoginFormProps) {
  const t = useTranslations("Admin.login");
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  const safeNext =
    nextPath &&
    nextPath.startsWith(`/${locale}/admin`) &&
    !nextPath.startsWith("//") &&
    nextPath !== `/${locale}/admin/login`
      ? nextPath
      : `/${locale}/admin`;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);
    setSubmitting(true);

    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      if (response.ok) {
        const json = (await response.json()) as {
          data?: { user?: { mustChangePassword?: boolean } };
        };
        const target = json.data?.user?.mustChangePassword
          ? `/${locale}/admin/account`
          : safeNext;
        router.replace(target);
        router.refresh();
        return;
      }

      if (response.status === 429) {
        setError(t("rateLimited"));
      } else if (response.status === 400 || response.status === 401) {
        setError(t("invalidCredentials"));
      } else {
        setError(t("genericError"));
      }
    } catch {
      setError(t("genericError"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-400/50 bg-red-400/10 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      <Input
        type="text"
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        dir="ltr"
        className="text-start"
        label={t("identifierLabel")}
        placeholder={t("identifierPlaceholder")}
        value={identifier}
        onChange={(event) => setIdentifier(event.target.value)}
      />

      <Input
        type="password"
        name="password"
        autoComplete="current-password"
        required
        label={t("passwordLabel")}
        placeholder={t("passwordPlaceholder")}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />

      <Button type="submit" size="lg" className="w-full" disabled={submitting}>
        {submitting ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
