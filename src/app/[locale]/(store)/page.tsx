import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Benefits } from "@/features/home/components/Benefits";
import { CardHolderStudio } from "@/features/home/components/CardHolderStudio";
import {
  CollectionsGrid,
  type CollectionSummary,
} from "@/features/home/components/CollectionsGrid";
import { CraftStory } from "@/features/home/components/CraftStory";
import { Faq } from "@/features/home/components/Faq";
import { FeaturedProducts } from "@/features/home/components/FeaturedProducts";
import { FinalCta } from "@/features/home/components/FinalCta";
import { Hero } from "@/features/home/components/Hero";
import { HowItWorks } from "@/features/home/components/HowItWorks";
import { ProblemSection } from "@/features/home/components/ProblemSection";
import { PromoBanners } from "@/features/home/components/PromoBanners";
import { TaglineReveal } from "@/features/home/components/TaglineReveal";
import { TrustStrip } from "@/features/home/components/TrustStrip";
import type { Locale } from "@/i18n/routing";
import { getActiveBanners } from "@/server/modules/banners/queries";
import { getAllProducts } from "@/server/modules/catalog/queries";
import { buildPageMetadata } from "@/server/seo";
import { PRODUCT_CATEGORIES, type Product } from "@/shared/types/product";

export const dynamic = "force-dynamic";

/** Product the 3D studio sends visitors to (a personalisable card holder). */
const STUDIO_PRODUCT_SLUG = "slim-card-holder";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Meta" });
  return buildPageMetadata({
    locale: locale as Locale,
    pathname: "/",
    title: t("home.title"),
    description: t("home.description"),
  });
}

function summarise(products: Product[]): CollectionSummary[] {
  return PRODUCT_CATEGORIES.map((category) => {
    const inCategory = products.filter((p) => p.category === category);
    const cheapest = inCategory.reduce<Product | undefined>(
      (min, p) => (!min || p.price < min.price ? p : min),
      undefined,
    );
    const lead = inCategory.find((p) => p.isFeatured) ?? inCategory[0];
    return { category, fromPrice: cheapest?.price, image: lead?.images[0] };
  });
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  const [products, banners] = await Promise.all([getAllProducts(), getActiveBanners()]);
  const featured = products.filter((p) => p.isFeatured).slice(0, 4);
  const studioProduct = products.find(
    (p) => p.slug === STUDIO_PRODUCT_SLUG && p.isCustomizable,
  );

  return (
    <>
      <Hero />
      <ProblemSection />
      <Benefits />
      <CollectionsGrid collections={summarise(products)} />
      <FeaturedProducts products={featured} />
      <TaglineReveal />
      <CardHolderStudio productSlug={studioProduct?.slug} />
      <HowItWorks locale={locale} />
      <CraftStory />
      <PromoBanners banners={banners} />
      <TrustStrip />
      <Faq />
      <FinalCta />
    </>
  );
}
