import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { AdminProductForm } from "@/components/admin/AdminProductForm";
import type { Locale } from "@/i18n/routing";
import { getAdminProductById } from "@/lib/admin/products-service";
import { objectIdSchema } from "@/lib/schemas/admin-5b";

export const dynamic = "force-dynamic";

export default async function EditAdminProductPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale as Locale);

  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) notFound();

  const product = await getAdminProductById(parsedId.data);
  if (!product) notFound();

  return <AdminProductForm initialProduct={product} />;
}
