import type { ColorKey, Product, ProductCategory } from "@/shared/types/product";

/** URL segment for each category: /shop/bags, /shop/wallets, /shop/accessories. */
export const CATEGORY_SLUGS: Record<ProductCategory, string> = {
  bag: "bags",
  wallet: "wallets",
  accessory: "accessories",
};

export function categoryFromSlug(slug: string): ProductCategory | undefined {
  return (Object.keys(CATEGORY_SLUGS) as ProductCategory[]).find(
    (category) => CATEGORY_SLUGS[category] === slug,
  );
}

export function categoryHref(category: ProductCategory): string {
  return `/shop/${CATEGORY_SLUGS[category]}`;
}

/** On-screen colour of each leather (swatches and the 3D preview). */
export const LEATHER_HEX: Record<ColorKey, string> = {
  tan: "#a86e3c",
  cognac: "#7b3f1e",
  espresso: "#3a261a",
  black: "#1c1a18",
  burgundy: "#5e1f24",
};

export type SortKey = "newest" | "priceAsc" | "priceDesc";

export interface CatalogFilters {
  category: ProductCategory | "all";
  query: string;
  sort: SortKey;
  /** Empty string = no bound. */
  minPrice: string;
  maxPrice: string;
  inStockOnly: boolean;
}

export function defaultFilters(category: CatalogFilters["category"]): CatalogFilters {
  return {
    category,
    query: "",
    sort: "newest",
    minPrice: "",
    maxPrice: "",
    inStockOnly: false,
  };
}

export function applyFilters(products: Product[], filters: CatalogFilters): Product[] {
  const query = filters.query.trim().toLowerCase();
  const min = filters.minPrice === "" ? -Infinity : Number(filters.minPrice);
  const max = filters.maxPrice === "" ? Infinity : Number(filters.maxPrice);

  const result = products.filter((product) => {
    if (filters.category !== "all" && product.category !== filters.category) return false;
    if (filters.inStockOnly && product.stock <= 0) return false;
    if (product.price < min || product.price > max) return false;
    if (query) {
      const haystack = [
        product.name.ar,
        product.name.en,
        product.description.ar,
        product.description.en,
      ]
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  return result.sort((a, b) => {
    switch (filters.sort) {
      case "priceAsc":
        return a.price - b.price;
      case "priceDesc":
        return b.price - a.price;
      default:
        return b.createdAt.localeCompare(a.createdAt);
    }
  });
}
