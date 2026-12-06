import { mockProducts } from "@/lib/mock/products";
import type { Product } from "@/types/product";

/**
 * Data-access layer. Everything is async so Phase 3 can replace the mock
 * source with Mongoose queries without touching any UI code.
 */
export async function getAllProducts(): Promise<Product[]> {
  return mockProducts;
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  return mockProducts.find((product) => product.slug === slug) ?? null;
}

export async function getFeaturedProducts(limit = 4): Promise<Product[]> {
  return mockProducts.filter((product) => product.isFeatured).slice(0, limit);
}

export async function getRelatedProducts(
  product: Product,
  limit = 4,
): Promise<Product[]> {
  const sameCategory = mockProducts.filter(
    (item) => item.id !== product.id && item.category === product.category,
  );
  const others = mockProducts.filter(
    (item) => item.id !== product.id && item.category !== product.category,
  );
  return [...sameCategory, ...others].slice(0, limit);
}
