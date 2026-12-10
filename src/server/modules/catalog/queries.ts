import { unstable_cache } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/server/db/connection";
import { CACHE_TAGS } from "@/server/cache-tags";
import { toPublicMediaUrl } from "@/shared/schemas/upload";
import { toProductDoc, type ProductDoc } from "@/server/db/models/Product";
import {
  COLOR_KEYS,
  MATERIAL_KEYS,
  type ColorKey,
  type MaterialKey,
  type Product,
  type ProductCategory,
  type ProductVariantGroup,
} from "@/shared/types/product";

export type ProductSortOption = "newest" | "priceAsc" | "priceDesc";

export interface ProductListQuery {
  category?: ProductCategory;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
  featured?: boolean;
  sort?: ProductSortOption;
  limit?: number;
}

const VALID_MATERIALS = new Set<MaterialKey>(MATERIAL_KEYS);
const VALID_COLORS = new Set<ColorKey>(COLOR_KEYS);

function toProduct(doc: ProductDoc): Product {
  const sizes: string[] = [];
  const materials: MaterialKey[] = [];
  const colors: ColorKey[] = [];
  const variantGroups: ProductVariantGroup[] = (doc.variants ?? []).map((group) => ({
    type: group.type,
    values: group.values.map((val) => {
      if (group.type === "size") sizes.push(val.key);
      if (group.type === "material" && VALID_MATERIALS.has(val.key as MaterialKey)) {
        materials.push(val.key as MaterialKey);
      }
      if (group.type === "color" && VALID_COLORS.has(val.key as ColorKey)) {
        colors.push(val.key as ColorKey);
      }
      return {
        key: val.key,
        label: { ar: val.label.ar, en: val.label.en },
        ...(val.priceDelta !== undefined ? { priceDelta: val.priceDelta } : {}),
        ...(val.stock !== undefined ? { stock: val.stock } : {}),
      };
    }),
  }));

  const images =
    doc.imageMeta && doc.imageMeta.length > 0
      ? doc.imageMeta.map((img) => toPublicMediaUrl(img.key || img.url))
      : (doc.images ?? []).map(toPublicMediaUrl);

  return {
    id: doc._id.toString(),
    slug: doc.slug,
    category: doc.category,
    name: { ar: doc.name.ar, en: doc.name.en },
    description: { ar: doc.description.ar, en: doc.description.en },
    price: doc.price,
    ...(doc.compareAtPrice !== undefined ? { compareAtPrice: doc.compareAtPrice } : {}),
    images,
    ...(doc.imageMeta && doc.imageMeta.length > 0
      ? {
          imageMeta: doc.imageMeta.map((img) => ({
            url: toPublicMediaUrl(img.key || img.url),
            ...(img.key ? { key: img.key } : {}),
            ...(img.alt ? { alt: { ar: img.alt.ar, en: img.alt.en } } : {}),
          })),
        }
      : {}),
    variants: { sizes, materials, colors },
    variantGroups,
    stock: doc.stock,
    isCustomizable: doc.isCustomizable,
    customization: {
      allowText: Boolean(doc.customization?.allowText),
      allowPhoto: Boolean(doc.customization?.allowPhoto),
      maxChars: doc.customization?.maxChars ?? 0,
    },
    active: doc.active,
    isFeatured: doc.featured,
    sortOrder: doc.sortOrder,
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

export async function listProducts(query: ProductListQuery = {}): Promise<Product[]> {
  const where: Prisma.ProductWhereInput = { active: true };
  if (query.category) where.category = query.category;
  if (query.featured !== undefined) where.featured = query.featured;
  if (query.inStockOnly) where.stock = { gt: 0 };

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    where.price = {
      ...(query.minPrice !== undefined ? { gte: query.minPrice } : {}),
      ...(query.maxPrice !== undefined ? { lte: query.maxPrice } : {}),
    };
  }

  const search = query.search?.trim();
  if (search) {
    // `contains` is case insensitive with MySQL's default utf8mb4 collation.
    where.OR = [
      { nameAr: { contains: search } },
      { nameEn: { contains: search } },
      { descriptionAr: { contains: search } },
      { descriptionEn: { contains: search } },
    ];
  }

  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    query.sort === "priceAsc"
      ? [{ price: "asc" }, { sortOrder: "asc" }]
      : query.sort === "priceDesc"
        ? [{ price: "desc" }, { sortOrder: "asc" }]
        : query.sort === "newest"
          ? [{ createdAt: "desc" }]
          : [{ sortOrder: "asc" }, { createdAt: "desc" }];

  const rows = await getDb().product.findMany({
    where,
    orderBy,
    ...(query.limit !== undefined && query.limit > 0 ? { take: query.limit } : {}),
  });
  return rows.map((row) => toProduct(toProductDoc(row)));
}

const getAllProductsCached = unstable_cache(
  async (): Promise<Product[]> => listProducts({ sort: "newest" }),
  ["products:all"],
  { tags: [CACHE_TAGS.products], revalidate: 300 },
);

export async function getAllProducts(): Promise<Product[]> {
  return getAllProductsCached();
}

const getProductSlugsCached = unstable_cache(
  async (): Promise<string[]> => {
    const rows = await getDb().product.findMany({
      where: { active: true },
      select: { slug: true },
      orderBy: { sortOrder: "asc" },
    });
    return rows.map((row) => row.slug);
  },
  ["products:slugs"],
  { tags: [CACHE_TAGS.products], revalidate: 300 },
);

export async function getProductSlugs(): Promise<string[]> {
  return getProductSlugsCached();
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  const normalized = slug.trim().toLowerCase();
  if (!normalized) return null;

  const getCached = unstable_cache(
    async (): Promise<Product | null> => {
      const row = await getDb().product.findFirst({
        where: { slug: normalized, active: true },
      });
      return row ? toProduct(toProductDoc(row)) : null;
    },
    ["products:slug", normalized],
    {
      tags: [CACHE_TAGS.products, CACHE_TAGS.product(normalized)],
      revalidate: 300,
    },
  );

  return getCached();
}

export async function getFeaturedProducts(limit = 4): Promise<Product[]> {
  const getCached = unstable_cache(
    async (): Promise<Product[]> => listProducts({ featured: true, limit }),
    ["products:featured", String(limit)],
    { tags: [CACHE_TAGS.products], revalidate: 300 },
  );

  return getCached();
}

export async function getRelatedProducts(
  product: Product,
  limit = 4,
): Promise<Product[]> {
  const getCached = unstable_cache(
    async (): Promise<Product[]> => {
      const db = getDb();
      const orderBy: Prisma.ProductOrderByWithRelationInput[] = [
        { sortOrder: "asc" },
        { createdAt: "desc" },
      ];
      const sameCategory = await db.product.findMany({
        where: { active: true, slug: { not: product.slug }, category: product.category },
        orderBy,
        take: limit,
      });

      if (sameCategory.length >= limit) {
        return sameCategory.map((row) => toProduct(toProductDoc(row)));
      }

      const remaining = limit - sameCategory.length;
      const others = await db.product.findMany({
        where: {
          active: true,
          slug: { not: product.slug },
          category: { not: product.category },
        },
        orderBy,
        take: remaining,
      });

      return [...sameCategory, ...others].map((row) => toProduct(toProductDoc(row)));
    },
    ["products:related", product.slug, product.category, String(limit)],
    { tags: [CACHE_TAGS.products], revalidate: 300 },
  );

  return getCached();
}
