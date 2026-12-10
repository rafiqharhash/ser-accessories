import { unstable_cache } from "next/cache";
import { connectDB } from "@/server/db/connection";
import { CACHE_TAGS } from "@/server/cache-tags";
import { toPublicMediaUrl } from "@/shared/schemas/upload";
import { ProductModel, type ProductDoc } from "@/server/db/models/Product";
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

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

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
  await connectDB();

  const filter: Record<string, unknown> = { active: true };
  if (query.category) filter.category = query.category;
  if (query.featured !== undefined) filter.featured = query.featured;
  if (query.inStockOnly) filter.stock = { $gt: 0 };

  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const priceFilter: Record<string, number> = {};
    if (query.minPrice !== undefined) priceFilter.$gte = query.minPrice;
    if (query.maxPrice !== undefined) priceFilter.$lte = query.maxPrice;
    filter.price = priceFilter;
  }

  const search = query.search?.trim();
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { "name.ar": pattern },
      { "name.en": pattern },
      { "description.ar": pattern },
      { "description.en": pattern },
    ];
  }

  const sortOrder: Record<string, 1 | -1> =
    query.sort === "priceAsc"
      ? { price: 1, sortOrder: 1 }
      : query.sort === "priceDesc"
        ? { price: -1, sortOrder: 1 }
        : query.sort === "newest"
          ? { createdAt: -1 }
          : { sortOrder: 1, createdAt: -1 };

  const cursor = ProductModel.find(filter).sort(sortOrder);
  if (query.limit !== undefined && query.limit > 0) {
    cursor.limit(query.limit);
  }

  const docs = await cursor.lean<ProductDoc[]>().exec();
  return docs.map(toProduct);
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
    await connectDB();
    const docs = await ProductModel.find({ active: true })
      .select({ slug: 1, _id: 0 })
      .sort({ sortOrder: 1 })
      .lean<{ slug: string }[]>()
      .exec();
    return docs.map((doc) => doc.slug);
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
      await connectDB();
      const doc = await ProductModel.findOne({ slug: normalized, active: true })
        .lean<ProductDoc | null>()
        .exec();
      return doc ? toProduct(doc) : null;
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
      await connectDB();
      const sameCategory = await ProductModel.find({
        active: true,
        slug: { $ne: product.slug },
        category: product.category,
      })
        .sort({ sortOrder: 1, createdAt: -1 })
        .limit(limit)
        .lean<ProductDoc[]>()
        .exec();

      if (sameCategory.length >= limit) {
        return sameCategory.map(toProduct);
      }

      const remaining = limit - sameCategory.length;
      const others = await ProductModel.find({
        active: true,
        slug: { $ne: product.slug },
        category: { $ne: product.category },
      })
        .sort({ sortOrder: 1, createdAt: -1 })
        .limit(remaining)
        .lean<ProductDoc[]>()
        .exec();

      return [...sameCategory, ...others].map(toProduct);
    },
    ["products:related", product.slug, product.category, String(limit)],
    { tags: [CACHE_TAGS.products], revalidate: 300 },
  );

  return getCached();
}
