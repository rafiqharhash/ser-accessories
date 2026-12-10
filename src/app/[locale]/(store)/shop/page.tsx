import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ShopView } from "@/features/shop/components/ShopView";
import { getAllProducts } from "@/server/modules/catalog/queries";
import type { Locale } from "@/i18n/routing";
import { buildPageMetadata } from "@/server/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Meta" });
  return buildPageMetadata({
    locale: locale as Locale,
    pathname: "/shop",
    title: t("shop.title"),
    description: t("shop.description"),
  });
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const products = await getAllProducts();
  return <ShopView category="all" products={products} />;
}
