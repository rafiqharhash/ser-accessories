import { getTranslations } from "next-intl/server";
import { getAllProducts } from "@/lib/data/products";
import type { CatalogFilters } from "@/lib/catalog";
import { Catalog } from "./Catalog";

const titleKey = {
  all: "title",
  ring: "ringsTitle",
  bracelet: "braceletsTitle",
} as const;

export async function ShopView({ category }: { category: CatalogFilters["category"] }) {
  const [t, products] = await Promise.all([getTranslations("Shop"), getAllProducts()]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-14">
      <header className="mb-12 max-w-2xl animate-fade-up">
        <p className="mb-3 text-sm tracking-[0.3em] text-gold">{t("eyebrow")}</p>
        <h1 className="mb-4 text-4xl sm:text-5xl">{t(titleKey[category])}</h1>
        <p className="text-xl text-cream/70">{t("subtitle")}</p>
      </header>
      <Catalog products={products} initialCategory={category} />
    </div>
  );
}
