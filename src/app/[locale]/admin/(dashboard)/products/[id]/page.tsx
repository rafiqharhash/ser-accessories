import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { AdminProductForm } from "@/features/admin/components/AdminProductForm";
import type { Locale } from "@/i18n/routing";
import { getAdminProductById } from "@/server/modules/catalog/admin-service";
import { objectIdSchema } from "@/shared/schemas/admin-catalog";
import { requireAdminPage } from "@/server/auth/admin/guard";

export const dynamic = "force-dynamic";

export default async function EditAdminProductPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);
  await requireAdminPage(locale);

  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const product = await getAdminProductById(parsedId.data);
  if (!product) notFound();

  return <AdminProductForm initialProduct={product} />;
}
