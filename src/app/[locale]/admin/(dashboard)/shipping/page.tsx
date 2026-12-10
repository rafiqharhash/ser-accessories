import { setRequestLocale } from "next-intl/server";
import { AdminShippingClient } from "@/features/admin/components/AdminShippingClient";
import type { Locale } from "@/i18n/routing";
import { listAdminShippingZones } from "@/server/modules/shipping/admin-service";
import { requireAdminPage } from "@/server/auth/admin/guard";

export const dynamic = "force-dynamic";

export default async function AdminShippingPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  await requireAdminPage(locale);

  const zones = await listAdminShippingZones();
  return <AdminShippingClient initialZones={zones} />;
}
