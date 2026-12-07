import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";
import type { Locale } from "@/i18n/routing";
import { getPublicSettings } from "@/lib/data/settings";
import { getActiveShippingZones } from "@/lib/data/shipping-zones";
import { buildPageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Meta" });
  return buildPageMetadata({
    locale: locale as Locale,
    pathname: "/checkout",
    title: t("checkout.title"),
    description: t("checkout.description"),
    noIndex: true,
  });
}

export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  const [zones, settings] = await Promise.all([
    getActiveShippingZones(),
    getPublicSettings(),
  ]);

  return <CheckoutClient zones={zones} settings={settings} />;
}
