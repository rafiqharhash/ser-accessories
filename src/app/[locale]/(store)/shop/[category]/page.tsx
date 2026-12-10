import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ShopView } from "@/features/shop/components/ShopView";
import type { Locale } from "@/i18n/routing";
import { getAllProducts } from "@/server/modules/catalog/queries";
import { buildPageMetadata } from "@/server/seo";
import { CATEGORY_SLUGS, categoryFromSlug } from "@/shared/catalog";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; category: string }>;

export function generateStaticParams() {
  return Object.values(CATEGORY_SLUGS).map((category) => ({ category }));
}

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { locale, category: slug } = await params;
  const category = categoryFromSlug(slug);
  if (!category) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "Meta" });
  return buildPageMetadata({
    locale: locale as Locale,
    pathname: `/shop/${slug}`,
    title: t(`categories.${category}.title`),
    description: t(`categories.${category}.description`),
  });
}

export default async function Page({ params }: { params: Params }) {
  const { locale, category: slug } = await params;
  const category = categoryFromSlug(slug);
  if (!category) notFound();
  setRequestLocale(locale as Locale);
  const products = await getAllProducts();
  return <ShopView category={category} products={products} />;
}
