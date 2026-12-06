import { setRequestLocale } from "next-intl/server";
import { CategoryTiles } from "@/components/home/CategoryTiles";
import { FeaturedProducts } from "@/components/home/FeaturedProducts";
import { Hero } from "@/components/home/Hero";
import { LensStory } from "@/components/home/LensStory";
import { TrustStrip } from "@/components/home/TrustStrip";
import { routing, type Locale } from "@/i18n/routing";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  return (
    <>
      <Hero />
      <TrustStrip />
      <CategoryTiles />
      <FeaturedProducts />
      <LensStory />
    </>
  );
}
