import type { Metadata } from "next";
import { routing, type Locale } from "@/i18n/routing";
import { useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { use, type ReactNode } from "react";
import { InteractiveDemo } from "@/features/design-system/components/InteractiveDemo";
import { Badge, Button } from "@/components/ui";
import { buildPageMetadata } from "@/server/seo";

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
  { key: "canvas", hex: "#F6F1E7", className: "bg-canvas" },
  { key: "surface", hex: "#FBF8F2", className: "bg-surface" },
  { key: "sunken", hex: "#EFE7D8", className: "bg-sunken" },
  { key: "espresso", hex: "#2B1D14", className: "bg-espresso" },
  { key: "umber", hex: "#5C4A3D", className: "bg-umber" },
  { key: "gold", hex: "#A8854A", className: "bg-gold" },
  { key: "goldDeep", hex: "#7F6130", className: "bg-gold-deep" },
  { key: "thread", hex: "#D9C59A", className: "bg-thread" },
] as const;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-16">
      <h2 className="mb-8 text-section">{title}</h2>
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
        <p className="text-body text-espresso/85">{t("intro")}</p>
      </header>

      <Section title={t("colors")}>
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-7">
          {colors.map((color) => (
            <li key={color.key} className="border border-espresso/12">
              <div className={`h-24 ${color.className} border-b border-espresso/12`} />
              <div className="p-3">
                <p className="text-small text-espresso">{t(`colorNames.${color.key}`)}</p>
                <p dir="ltr" className="text-start text-small text-umber">
                  {color.hex}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </Section>

      <Section title={t("typography")}>
        <div className="grid gap-8 md:grid-cols-2">
          <div lang="en" dir="ltr" className="space-y-4 border border-espresso/12 p-6">
            <p className="text-small font-semibold tracking-[0.06em] text-umber uppercase">
              {t("type.headingEn")}
            </p>
            <p className="font-cormorant text-section font-semibold">
              {t("type.sampleHeadingEn")}
            </p>
            <p className="text-small font-semibold tracking-[0.06em] text-umber uppercase">
              {t("type.bodyEn")}
            </p>
            <p className="font-manrope text-base font-normal text-espresso">
              {t("type.sampleBodyEn")}
            </p>
          </div>
          <div lang="ar" dir="rtl" className="space-y-4 border border-espresso/12 p-6">
            <p className="text-small font-semibold text-umber">{t("type.headingAr")}</p>
            <p className="font-amiri text-section leading-[1.45] font-bold">
              {t("type.sampleHeadingAr")}
            </p>
            <p className="text-small font-semibold text-umber">{t("type.bodyAr")}</p>
            <p className="font-plex-arabic text-[17px] leading-[1.8] font-normal text-espresso">
              {t("type.sampleBodyAr")}
            </p>
          </div>
        </div>

        <div className="mt-8 rounded-xl border border-espresso/12 bg-surface p-6">
          <h3 className="mb-5 text-product font-semibold text-gold-deep">
            {t("type.scaleTitle")}
          </h3>
          <dl className="divide-y divide-espresso/10">
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between">
              <dt className="text-small text-umber">{t("type.scaleHero")}</dt>
              <dd className="font-heading text-hero font-bold text-gold-deep">
                {locale === "ar" ? t("type.sampleHeadingAr") : t("type.sampleHeadingEn")}
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between">
              <dt className="text-small text-umber">{t("type.scaleSection")}</dt>
              <dd className="font-heading text-section font-bold text-espresso">
                {t("typography")}
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between">
              <dt className="text-small text-umber">{t("type.scaleProduct")}</dt>
              <dd className="font-heading text-product font-semibold text-espresso">
                {t("cardTitle")}
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between">
              <dt className="text-small text-umber">{t("type.scalePrice")}</dt>
              <dd className="text-price font-medium text-espresso">
                {locale === "ar" ? "١٬٨٥٠ ج.م" : "EGP 1,850"}
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between">
              <dt className="text-small text-umber">{t("type.scaleBody")}</dt>
              <dd className="max-w-lg text-body text-espresso">
                {locale === "ar" ? t("type.sampleBodyAr") : t("type.sampleBodyEn")}
              </dd>
            </div>
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between">
              <dt className="text-small text-umber">{t("type.scaleEyebrow")}</dt>
              <dd className="type-eyebrow">{t("badgeOutline")}</dd>
            </div>
            <div className="flex flex-col gap-1 py-4 sm:flex-row sm:items-baseline sm:justify-between">
              <dt className="text-small text-umber">{t("type.scaleSmall")}</dt>
              <dd className="text-small text-espresso/85">{t("motionText")}</dd>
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
        <p className="text-espresso/85">{t("motionText")}</p>
      </Section>

      <InteractiveDemo />
    </div>
  );
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}
