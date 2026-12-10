"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui";
import { callAccountApi } from "../api";
import { useErrorMessage } from "../use-error-message";

/** "Send the link again" button used after sign up and on unverified sign in. */
export function ResendVerification({ email }: { email: string }) {
  const t = useTranslations("Account");
  const locale = useLocale();
  const message = useErrorMessage();
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState<string>();

  async function resend() {
    setState("sending");
    setError(undefined);
    const result = await callAccountApi("resend-verification", { email, locale });
    if (result.ok) {
      setState("sent");
    } else {
      setError(message(result.code));
      setState("idle");
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => void resend()}
        disabled={state !== "idle"}
      >
        {state === "sending"
          ? t("sending")
          : state === "sent"
            ? t("resent")
            : t("resend")}
      </Button>
      <p aria-live="polite" className="text-small text-umber">
        {state === "sent" ? t("resentText", { email }) : error}
      </p>
    </div>
  );
}
