import { setRequestLocale } from "next-intl/server";
import { AdminBannersClient } from "@/features/admin/components/AdminBannersClient";
import type { Locale } from "@/i18n/routing";
import { listAdminBanners } from "@/server/modules/banners/admin-service";
import { requireAdminPage } from "@/server/auth/admin/guard";

export const dynamic = "force-dynamic";

export default async function AdminBannersPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  await requireAdminPage(locale);

  const banners = await listAdminBanners();
  return <AdminBannersClient initialBanners={banners} />;
}
