import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TrackOrderClient } from "@/features/orders/components/TrackOrderClient";
import { routing, type Locale } from "@/i18n/routing";
import { buildPageMetadata } from "@/server/seo";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Meta" });
  return buildPageMetadata({
    locale: locale as Locale,
    pathname: "/track",
    title: t("track.title"),
    description: t("track.description"),
    noIndex: true,
  });
}

export default async function TrackOrderPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return <TrackOrderClient />;
}
