import type { ReactNode } from "react";
import { setRequestLocale } from "next-intl/server";
import { AdminShell } from "@/components/admin/AdminShell";
import type { Locale } from "@/i18n/routing";
import { requireAdminPage } from "@/lib/auth/admin-guard";
import { getAwaitingReviewCount } from "@/lib/orders/admin-service";

export const dynamic = "force-dynamic";

export default async function AdminDashboardLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  const [admin, awaitingReviewCount] = await Promise.all([
    requireAdminPage(locale),
    getAwaitingReviewCount(),
  ]);

  return (
    <AdminShell admin={admin} initialReviewCount={awaitingReviewCount}>
      {children}
    </AdminShell>
  );
}
