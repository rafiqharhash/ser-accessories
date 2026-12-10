import { setRequestLocale } from "next-intl/server";
import { AdminCouponsClient } from "@/components/admin/AdminCouponsClient";
import type { Locale } from "@/i18n/routing";
import { listAdminCoupons } from "@/lib/admin/coupons-service";

export const dynamic = "force-dynamic";

export default async function AdminCouponsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  const coupons = await listAdminCoupons();
  return <AdminCouponsClient initialCoupons={coupons} />;
}
