import type { Metadata } from "next";
import { routing, type Locale } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { use, type ReactNode } from "react";
import { InteractiveDemo } from "@/components/design-system/InteractiveDemo";
import { Badge, Button } from "@/components/ui";
import { buildPageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Meta" });
  return buildPageMetadata({
    locale: locale as Locale,
    pathname: "/design-system",
    title: t("title"),
    description: t("description"),
    noIndex: true,
  });
}

const colors = [
  { key: "ink", hex: "#0A0A0A", className: "bg-ink" },
  { key: "charcoal", hex: "#161616", className: "bg-charcoal" },
  { key: "gold", hex: "#C9A24B", className: "bg-gold" },
  { key: "goldLight", hex: "#E5C77A", className: "bg-gold-light" },
  { key: "goldDark", hex: "#9A7B2F", className: "bg-gold-dark" },
  { key: "cream", hex: "#F5EFE0", className: "bg-cream" },
  { key: "muted", hex: "#8C8C8C", className: "bg-muted" },
] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-16">
      <h2 className="mb-2 text-section font-bold text-gold">{title}</h2>
      <div className="mb-8 gold-line opacity-60" />
      {children}
    </section>
  );
}

export default function DesignSystemPage({
  params,
}: PageProps<"/[locale]/design-system">) {
  const { locale } = use(params);
  setRequestLocale(locale as "ar" | "en");
  const t = useTranslations("DesignSystem");

  return (
    <div className="mx-auto max-w-6xl animate-fade-in px-6 py-16">
      <header className="mb-16 max-w-2xl">
        <h1 className="mb-4 text-hero font-bold">{t("title")}</h1>
        <p className="text-body text-cream/85">{t("intro")}</p>
      </header>

      <Section title={t("colors")}>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
          {colors.map((color) => (
            <li key={color.key} className="border border-gold/25">
              <div className={`h-24 ${color.className} border-b border-gold/25`} />
              <div className="p-3">
                <p className="text-small text-cream">{t(`colorNames.${color.key}`)}</p>
                <p dir="ltr" className="text-start text-small text-muted">
                  {color.hex}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t("typography")}>
        <div className="grid gap-8 md:grid-cols-2">
          <div lang="en" dir="ltr" className="space-y-4 border border-gold/25 p-6">
            <p className="text-small font-semibold tracking-[0.06em] text-muted uppercase">
              {t("type.headingEn")}
            </p>
            <p className="font-cinzel text-section font-bold text-gold-light">
              {t("type.sampleHeadingEn")}
            </p>
            <p className="text-small font-semibold tracking-[0.06em] text-muted uppercase">
              {t("type.bodyEn")}
            </p>
            <p className="font-inter text-[17px] leading-[1.7] font-normal text-cream">
              {t("type.sampleBodyEn")}
            </p>
          </div>
          <div lang="ar" dir="rtl" className="space-y-4 border border-gold/25 p-6">
            <p className="text-small font-semibold text-muted">{t("type.headingAr")}</p>
            <p className="font-el-messiri text-section font-bold text-gold-light">
              {t("type.sampleHeadingAr")}
            </p>
            <p className="text-small font-semibold text-muted">{t("type.bodyAr")}</p>
            <p className="font-cairo text-[19px] leading-[1.9] font-medium text-cream">
              {t("type.sampleBodyAr")}
            </p>
          </div>
        </div>

        <div className="mt-8 border border-gold/25 bg-charcoal p-6">
          <h3 className="mb-5 text-product font-semibold text-gold rtl:font-bold">
            {t("type.scaleTitle")}
          </h3>
          <dl className="divide-y divide-gold/15">
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between">
              <dt className="text-small text-muted">{t("type.scaleHero")}</dt>
              <dd className="font-heading text-hero font-bold text-gold-light">
                {locale === "ar" ? t("type.sampleHeadingAr") : t("type.sampleHeadingEn")}
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between">
              <dt className="text-small text-muted">{t("type.scaleSection")}</dt>
              <dd className="font-heading text-section font-bold text-cream">
                {t("typography")}
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between">
              <dt className="text-small text-muted">{t("type.scaleProduct")}</dt>
              <dd className="font-heading text-product font-semibold text-cream rtl:font-bold">
                {t("cardTitle")}
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between">
              <dt className="text-small text-muted">{t("type.scalePrice")}</dt>
              <dd className="font-heading text-price font-semibold text-gold-light rtl:font-bold">
                {locale === "ar" ? "١٬٨٥٠ ج.م" : "EGP 1,850"}
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between">
              <dt className="text-small text-muted">{t("type.scaleBody")}</dt>
              <dd className="max-w-lg text-body text-cream">
                {locale === "ar" ? t("type.sampleBodyAr") : t("type.sampleBodyEn")}
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between">
              <dt className="text-small text-muted">{t("type.scaleEyebrow")}</dt>
              <dd className="type-eyebrow text-gold">{t("badgeOutline")}</dd>
            </div>
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between">
              <dt className="text-small text-muted">{t("type.scaleSmall")}</dt>
              <dd className="text-small text-cream/85">{t("motionText")}</dd>
            </div>
          </dl>
        </div>
      </Section>

      <Section title={t("buttons")}>
        <div className="flex flex-wrap items-center gap-4">
          <Button>{t("buttonPrimary")}</Button>
          <Button variant="outline">{t("buttonOutline")}</Button>
          <Button variant="ghost">{t("buttonGhost")}</Button>
          <Button disabled>{t("buttonDisabled")}</Button>
          <Button size="sm">{t("buttonSmall")}</Button>
          <Button size="lg">{t("buttonLarge")}</Button>
        </div>
      </Section>

      <Section title={t("badges")}>
        <div className="flex flex-wrap gap-3">
          <Badge variant="gold">{t("badgeNew")}</Badge>
          <Badge>{t("badgeOutline")}</Badge>
          <Badge variant="muted">{t("badgeGold")}</Badge>
          <Badge variant="success">{t("badgeSuccess")}</Badge>
          <Badge variant="danger">{t("badgeDanger")}</Badge>
        </div>
      </Section>

      <Section title={t("motion")}>
        <p className="text-cream/85">{t("motionText")}</p>
      </Section>

      <InteractiveDemo />
    </div>
  );
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}
