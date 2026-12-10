import { setRequestLocale } from "next-intl/server";
import { AdminAccountClient } from "@/features/admin/components/AdminAccountClient";
import type { Locale } from "@/i18n/routing";
import { requireAdminPage } from "@/server/auth/admin/guard";

export const dynamic = "force-dynamic";

export default async function AdminAccountPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  const admin = await requireAdminPage(locale, { allowPendingPasswordChange: true });
  return <AdminAccountClient admin={admin} />;
}
