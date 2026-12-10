import { setRequestLocale } from "next-intl/server";
import { AdminProductForm } from "@/components/admin/AdminProductForm";
import type { Locale } from "@/i18n/routing";

export const dynamic = "force-dynamic";

export default async function NewAdminProductPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return <AdminProductForm />;
}
