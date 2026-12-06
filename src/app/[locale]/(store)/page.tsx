import { setRequestLocale } from "next-intl/server";
import { CategoryTiles } from "@/components/home/CategoryTiles";
import { FeaturedProducts } from "@/components/home/FeaturedProducts";
import { Hero } from "@/components/home/Hero";
import { LensStory } from "@/components/home/LensStory";
import { PromoBanners } from "@/components/home/PromoBanners";
import { TrustStrip } from "@/components/home/TrustStrip";
import type { Locale } from "@/i18n/routing";

export const dynamic = "force-dynamic";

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
      <PromoBanners />
      <CategoryTiles />
      <FeaturedProducts />
      <LensStory />
    </>
  );
}
