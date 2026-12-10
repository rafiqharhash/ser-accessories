import Image from "next/image";
import { useTranslations } from "next-intl";
import { buttonStyles } from "@/components/ui";
import { Link } from "@/i18n/navigation";

export function Hero() {
  const t = useTranslations("Home.hero");
  const tBrand = useTranslations("Brand");

  return (
    <section className="relative isolate flex min-h-[calc(100dvh-5rem)] items-center justify-center overflow-hidden px-4 py-12 text-center sm:px-6">
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_50%_35%,rgba(201,162,75,0.22),transparent_60%),radial-gradient(ellipse_at_50%_100%,rgba(154,123,47,0.18),transparent_55%)]"
      />
      <div
        aria-hidden="true"
        className="absolute inset-4 -z-10 border border-gold/20 sm:inset-10"
      />
      <div className="mx-auto max-w-3xl">
        <Image
          src="/logo.png"
          alt={tBrand("logoAlt")}
          width={76}
          height={76}
          priority
          fetchPriority="high"
          className="mx-auto mb-5 size-16 animate-fade-in object-contain sm:size-20"
        />
        <p className="mb-5 animate-fade-in type-eyebrow text-gold sm:mb-6">
          {t("eyebrow")}
        </p>
        <h1 className="mb-6 animate-fade-up bg-linear-to-b from-gold-light via-gold to-gold-dark bg-clip-text text-hero leading-tight font-bold break-words text-transparent ltr:tracking-[0.04em] ltr:uppercase">
          {t("title")}
        </h1>
        <div className="mx-auto mb-6 gold-line w-48 animate-fade-in" />
        <p className="mx-auto mb-10 max-w-xl animate-fade-up text-body text-cream/85 [animation-delay:150ms] sm:text-xl">
          {t("subtitle")}
        </p>
        <div className="flex animate-fade-up flex-col items-center justify-center gap-4 [animation-delay:300ms] sm:flex-row">
          <Link
            href="/shop"
            className={buttonStyles("primary", "lg", "w-full sm:w-auto")}
          >
            {t("cta")}
          </Link>
          <Link
            href="/product/lens-photo-bracelet"
            className={buttonStyles("outline", "lg", "w-full sm:w-auto")}
          >
            {t("secondary")}
          </Link>
        </div>
      </div>
    </section>
  );
}
