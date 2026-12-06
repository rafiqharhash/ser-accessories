import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";

export default function AdminPlaceholderPage({ params }: PageProps<"/[locale]/admin">) {
  const { locale } = use(params);
  setRequestLocale(locale as "ar" | "en");
  const t = useTranslations("Admin");

  return (
    <main className="mx-auto max-w-2xl px-6 py-32 text-center">
      <h1 className="mb-4 text-3xl text-gold">{t("title")}</h1>
      <div className="mb-6 gold-line" />
      <p className="text-cream/70">{t("placeholder")}</p>
    </main>
  );
}
