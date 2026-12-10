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
        <p className="mb-3 type-eyebrow text-gold">{t("eyebrow")}</p>
        <h1 className="mb-4 text-section font-bold">{t(titleKey[category])}</h1>
        <p className="text-body text-cream/80">{t("subtitle")}</p>
      </header>
      <Catalog products={products} initialCategory={category} />
    </div>
  );
}
