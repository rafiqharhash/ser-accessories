import { setRequestLocale } from "next-intl/server";
import { AdminCouponsClient } from "@/features/admin/components/AdminCouponsClient";
import type { Locale } from "@/i18n/routing";
import { listAdminCoupons } from "@/server/modules/coupons/admin-service";
import { requireAdminPage } from "@/server/auth/admin/guard";

export const dynamic = "force-dynamic";

export default async function AdminCouponsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  await requireAdminPage(locale);

  const coupons = await listAdminCoupons();
  return <AdminCouponsClient initialCoupons={coupons} />;
}
