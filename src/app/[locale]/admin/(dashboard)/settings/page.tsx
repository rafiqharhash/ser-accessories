import { setRequestLocale } from "next-intl/server";
import { AdminSettingsClient } from "@/components/admin/AdminSettingsClient";
import type { Locale } from "@/i18n/routing";
import { getAdminSettings } from "@/lib/admin/settings-service";
import { requireAdminPage } from "@/lib/auth/admin-guard";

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
