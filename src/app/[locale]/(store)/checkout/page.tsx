import { setRequestLocale } from "next-intl/server";
import { CheckoutClient } from "@/components/checkout/CheckoutClient";
import type { Locale } from "@/i18n/routing";
import { getPublicSettings } from "@/lib/data/settings";
import { getActiveShippingZones } from "@/lib/data/shipping-zones";

export const dynamic = "force-dynamic";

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
