import type { ReactNode } from "react";
import { setRequestLocale } from "next-intl/server";
import { AdminShell } from "@/features/admin/components/AdminShell";
import type { Locale } from "@/i18n/routing";
import { requireAdminPage } from "@/server/auth/admin/guard";
import { getAwaitingReviewCount } from "@/server/modules/orders/admin-service";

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
    // Each page enforces its own access; the shell must also render the password page.
    requireAdminPage(locale, { allowPendingPasswordChange: true }),
    getAwaitingReviewCount(),
  ]);

  return (
    <AdminShell admin={admin} initialReviewCount={awaitingReviewCount}>
      {children}
    </AdminShell>
  );
}
