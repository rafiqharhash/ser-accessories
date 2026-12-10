import { setRequestLocale } from "next-intl/server";
import { AdminTeamClient } from "@/features/admin/components/AdminTeamClient";
import type { Locale } from "@/i18n/routing";
import { listAdminTeam } from "@/server/modules/admins/service";
import { requireAdminPage } from "@/server/auth/admin/guard";

export const dynamic = "force-dynamic";

export default async function AdminTeamPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  const admin = await requireAdminPage(locale, { roles: ["owner"] });
  const members = await listAdminTeam();

  return <AdminTeamClient initialMembers={members} currentAdminId={admin.id} />;
}
