"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button, buttonStyles } from "@/components/ui";
import { Link } from "@/i18n/navigation";

export default function LocaleError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations("Errors.generic");

  useEffect(() => {
    console.error(
      JSON.stringify({
        level: "error",
        context: "LocaleErrorBoundary",
        digest: error.digest,
      }),
    );
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[70dvh] max-w-2xl flex-col items-center justify-center px-6 py-24 text-center">
      <p className="mb-3 font-heading text-xs tracking-[0.35em] text-gold">
        {t("eyebrow")}
      </p>
      <h1 className="mb-4 text-3xl text-cream sm:text-4xl">{t("title")}</h1>
      <div className="mb-6 gold-line w-28 opacity-70" />
      <p className="mb-10 max-w-md text-base text-cream/70">{t("subtitle")}</p>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <Button type="button" size="lg" onClick={() => reset()}>
          {t("retryCta")}
        </Button>
        <Link href="/" className={buttonStyles("outline", "lg")}>
          {t("homeCta")}
        </Link>
      </div>
    </main>
  );
}
