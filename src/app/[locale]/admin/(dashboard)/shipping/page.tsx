import { setRequestLocale } from "next-intl/server";
import { AdminShippingClient } from "@/components/admin/AdminShippingClient";
import type { Locale } from "@/i18n/routing";
import { listAdminShippingZones } from "@/lib/admin/shipping-service";

export const dynamic = "force-dynamic";

export default async function AdminShippingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  const zones = await listAdminShippingZones();
  return <AdminShippingClient initialZones={zones} />;
}
