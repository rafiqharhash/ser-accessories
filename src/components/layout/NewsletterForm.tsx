"use client";

import { useId, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button, Input, useToast } from "@/components/ui";

export function NewsletterForm() {
  const t = useTranslations("Newsletter");
  const { toast } = useToast();
  const id = useId();
  const [error, setError] = useState<string>();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const email = String(new FormData(form).get("email") ?? "").trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError(t("invalid"));
      return;
    }
    // No backend yet: subscription storage arrives in a later phase.
    setError(undefined);
    form.reset();
    toast(t("success"), "success");
  }

  return (
    <section className="mx-auto grid max-w-6xl items-center gap-8 px-6 py-14 md:grid-cols-2">
      <div>
        <h2 className="mb-2 text-2xl text-gold">{t("title")}</h2>
        <p className="text-cream/70">{t("text")}</p>
      </div>
      <form
        onSubmit={onSubmit}
        noValidate
        className="flex flex-col items-start gap-3 sm:flex-row"
      >
        <Input
          id={id}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          label={t("label")}
          placeholder={t("placeholder")}
          error={error}
          dir="ltr"
          className="text-start"
        />
        <Button type="submit" className="sm:mt-7">
          {t("submit")}
        </Button>
      </form>
    </section>
  );
}
