import { routing } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { use } from "react";
import { buttonStyles } from "@/components/ui";
import { Link } from "@/i18n/navigation";

export default function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = use(params);
  setRequestLocale(locale as "ar" | "en");
  const t = useTranslations("Home");

  return (
    <section className="mx-auto flex max-w-3xl flex-col items-center px-6 py-28 text-center sm:py-40">
      <p className="mb-6 animate-fade-in text-sm tracking-[0.4em] text-gold">
        {t("eyebrow")}
      </p>
      <h1 className="mb-6 animate-fade-up text-4xl leading-tight sm:text-6xl">
        {t("title")}
      </h1>
      <div className="mb-6 gold-line w-40 animate-fade-in" />
      <p className="mb-10 animate-fade-up text-xl text-cream/70 [animation-delay:150ms]">
        {t("subtitle")}
      </p>
      <Link
        href="/design-system"
        className={buttonStyles(
          "primary",
          "lg",
          "animate-fade-up [animation-delay:300ms]",
        )}
      >
        {t("cta")}
      </Link>
    </section>
  );
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}
