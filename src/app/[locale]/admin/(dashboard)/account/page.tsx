import { setRequestLocale } from "next-intl/server";
import { AdminAccountClient } from "@/components/admin/AdminAccountClient";
import type { Locale } from "@/i18n/routing";
import { requireAdminPage } from "@/lib/auth/admin-guard";

export const dynamic = "force-dynamic";

export default async function AdminAccountPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  const admin = await requireAdminPage(locale);
  return <AdminAccountClient admin={admin} />;
}
