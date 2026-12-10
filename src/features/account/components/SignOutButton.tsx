"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui";
import { useRouter } from "@/i18n/navigation";

export function SignOutButton() {
  const t = useTranslations("Account");
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function signOut() {
    setBusy(true);
    await fetch("/api/account/sign-out", { method: "POST" }).catch(() => undefined);
    router.replace("/");
    router.refresh();
  }

  return (
    <Button variant="outline" size="sm" onClick={() => void signOut()} disabled={busy}>
      {busy ? t("signingOut") : t("signOut")}
    </Button>
  );
}
