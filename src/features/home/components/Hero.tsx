import Image from "next/image";
import { useTranslations } from "next-intl";
import { buttonStyles } from "@/components/ui";
import { Link } from "@/i18n/navigation";

export function Hero() {
  const t = useTranslations("Home.hero");
  const proofs = [t("proof1"), t("proof2"), t("proof3")];

  return (
    <section className="mx-auto grid max-w-6xl items-center gap-12 px-6 pt-16 pb-20 md:px-8 lg:grid-cols-[1.1fr_1fr] lg:gap-16 lg:pt-24 lg:pb-24">
      <div className="flex flex-col gap-8">
        <p className="enter type-eyebrow">{t("eyebrow")}</p>
        <h1 className="enter max-w-[680px] bg-linear-to-r from-espresso to-[#6b5646] bg-clip-text text-hero text-transparent [animation-delay:80ms] md:whitespace-pre-line rtl:bg-linear-to-l">
          {t("title")}
        </h1>
        <p className="enter max-w-[560px] text-lg text-umber [animation-delay:160ms]">
          {t("subtitle")}
        </p>
        <div className="enter flex flex-wrap items-center gap-x-6 gap-y-2 [animation-delay:240ms]">
          <Link href="/#personalise" className={buttonStyles("primary", "lg")}>
            {t("cta")}
          </Link>
          <Link
            href="/shop"
            className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:text-gold-deep hover:underline"
          >
            {t("secondary")}
          </Link>
        </div>
        <ul className="enter flex flex-wrap gap-x-6 gap-y-2 border-t border-espresso/12 pt-6 text-small text-umber [animation-delay:320ms]">
          {proofs.map((proof) => (
            <li key={proof} className="flex items-center gap-2">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-gold" />
              {proof}
            </li>
          ))}
        </ul>
      </div>
      <div className="enter relative aspect-[4/5] overflow-hidden rounded-2xl bg-sunken [animation-delay:200ms]">
        <Image
          src="/images/hero-workshop.svg"
          alt={t("imageAlt")}
          fill
          priority
          sizes="(min-width: 1024px) 45vw, 100vw"
          className="object-cover"
        />
      </div>
    </section>
  );
}
