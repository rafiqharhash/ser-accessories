import { setRequestLocale } from "next-intl/server";
import { AdminBannersClient } from "@/components/admin/AdminBannersClient";
import type { Locale } from "@/i18n/routing";
import { listAdminBanners } from "@/lib/admin/banners-service";

export const dynamic = "force-dynamic";

export default async function AdminBannersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  const banners = await listAdminBanners();
  return <AdminBannersClient initialBanners={banners} />;
}
