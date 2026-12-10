import { setRequestLocale } from "next-intl/server";
import { AdminSettingsClient } from "@/features/admin/components/AdminSettingsClient";
import type { Locale } from "@/i18n/routing";
import { getAdminSettings } from "@/server/modules/settings/admin-service";
import { requireAdminPage } from "@/server/auth/admin/guard";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  await requireAdminPage(locale, { roles: ["owner"] });
  const settings = await getAdminSettings();

  return <AdminSettingsClient initialSettings={settings} />;
}
