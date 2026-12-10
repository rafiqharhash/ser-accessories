import { setRequestLocale } from "next-intl/server";
import { AdminTeamClient } from "@/components/admin/AdminTeamClient";
import type { Locale } from "@/i18n/routing";
import { listAdminTeam } from "@/lib/admin/team-service";
import { requireAdminPage } from "@/lib/auth/admin-guard";

export const dynamic = "force-dynamic";

export default async function AdminTeamPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  await requireAdminPage(locale, { roles: ["owner"] });
  const members = await listAdminTeam();

  return <AdminTeamClient initialMembers={members} />;
}
