import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { AdminOrderDetailClient } from "@/features/admin/components/AdminOrderDetailClient";
import type { Locale } from "@/i18n/routing";
import { requireAdminPage } from "@/server/auth/admin/guard";
import { getAdminOrderDetail } from "@/server/modules/orders/admin-service";
import { objectIdSchema } from "@/shared/schemas/admin-orders";

export const dynamic = "force-dynamic";

export default async function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);

  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const admin = await requireAdminPage(locale);
  const order = await getAdminOrderDetail(parsedId.data, admin.role);
  if (!order) notFound();

  return <AdminOrderDetailClient initialOrder={order} adminRole={admin.role} />;
}
