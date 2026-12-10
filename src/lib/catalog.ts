import type { Product, ProductCategory } from "@/types/product";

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
