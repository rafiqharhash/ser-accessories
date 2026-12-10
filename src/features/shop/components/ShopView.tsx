import { getTranslations } from "next-intl/server";
import type { CatalogFilters } from "@/shared/catalog";
import type { Product } from "@/shared/types/product";
import { Catalog } from "./Catalog";

const titleKey = {
  all: "title",
  bag: "bagsTitle",
  wallet: "walletsTitle",
  accessory: "accessoriesTitle",
} as const;

export async function ShopView({
  category,
  products,
}: {
  category: CatalogFilters["category"];
  products: Product[];
}) {
  const t = await getTranslations("Shop");

  return (
    <div className="mx-auto max-w-6xl px-6 py-16 md:px-8">
      <header className="mb-12 max-w-2xl">
        <p className="enter mb-3 type-eyebrow">{t("eyebrow")}</p>
        <h1 className="enter mb-4 text-section [animation-delay:80ms]">
          {t(titleKey[category])}
        </h1>
        <p className="enter text-lg text-umber [animation-delay:160ms]">
          {t("subtitle")}
        </p>
      </header>
      <Catalog products={products} initialCategory={category} />
    </div>
  );
}
