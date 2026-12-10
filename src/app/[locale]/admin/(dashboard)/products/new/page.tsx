import { setRequestLocale } from "next-intl/server";
import { AdminProductForm } from "@/features/admin/components/AdminProductForm";
import type { Locale } from "@/i18n/routing";
import { requireAdminPage } from "@/server/auth/admin/guard";

export const dynamic = "force-dynamic";

export default async function NewAdminProductPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  await requireAdminPage(locale);
  return <AdminProductForm />;
}
