"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button, buttonStyles } from "@/components/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { callAccountApi } from "../api";
import { useErrorMessage } from "../use-error-message";
import { FormAlert } from "./AuthCard";

/**
 * The customer presses a button to confirm. Using a button (POST) instead of
 * confirming on page load means email link scanners cannot use up the token.
 */
export function VerifyEmail({ token }: { token?: string }) {
  const t = useTranslations("Account");
  const message = useErrorMessage();
  const router = useRouter();
  const [state, setState] = useState<"idle" | "working" | "error">(
    token ? "idle" : "error",
  );
  const [error, setError] = useState<string | undefined>(
    token ? undefined : message("TOKEN_INVALID"),
  );

  async function confirm() {
    setState("working");
    const result = await callAccountApi("verify", { token });
    if (result.ok) {
      router.replace("/account?welcome=1");
      router.refresh();
      return;
    }
    setError(message(result.code));
    setState("error");
  }

  if (state === "error") {
    return (
      <div className="flex flex-col gap-4">
        <FormAlert>{error}</FormAlert>
        <Link href="/account/sign-in" className={buttonStyles("outline", "md")}>
          {t("backToSignIn")}
        </Link>
      </div>
    );
  }

  return (
    <Button
      size="lg"
      className="w-full"
      onClick={() => void confirm()}
      disabled={state === "working"}
    >
      {state === "working" ? t("verifying") : t("verifyCta")}
    </Button>
  );
}
