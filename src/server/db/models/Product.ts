import type { Product } from "@/generated/prisma/client";
import type {
  LocalizedText,
  ProductCategory,
  ProductVariantType,
} from "@/shared/types/product";
import { jsonArray, opt } from "./_util";

export interface ProductVariantValueDoc {
  key: string;
  label: LocalizedText;
  priceDelta?: number;
  stock?: number;
}

export interface ProductVariantGroupDoc {
  type: ProductVariantType;
  values: ProductVariantValueDoc[];
}

export interface ProductImageMetaDoc {
  url: string;
  key?: string;
  alt?: LocalizedText;
}

export interface ProductDoc {
  _id: string;
  slug: string;
  category: ProductCategory;
  name: LocalizedText;
  description: LocalizedText;
  price: number;
  compareAtPrice?: number;
  images: string[];
  imageMeta?: ProductImageMetaDoc[];
  variants: ProductVariantGroupDoc[];
  stock: number;
  isCustomizable: boolean;
  customization: {
    allowText: boolean;
    allowPhoto: boolean;
    maxChars: number;
  };
  active: boolean;
  featured: boolean;
  sortOrder: number;
  version: number;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export function toProductDoc(row: Product): ProductDoc {
  return {
    _id: row.id,
    slug: row.slug,
    category: row.category as ProductCategory,
    name: { ar: row.nameAr, en: row.nameEn },
    description: { ar: row.descriptionAr, en: row.descriptionEn },
    price: row.price,
    compareAtPrice: opt(row.compareAtPrice),
    images: jsonArray<string>(row.images),
    imageMeta: Array.isArray(row.imageMeta)
      ? (row.imageMeta as unknown as ProductImageMetaDoc[])
      : undefined,
    variants: jsonArray<ProductVariantGroupDoc>(row.variants),
    stock: row.stock,
    isCustomizable: row.isCustomizable,
    customization: {
      allowText: row.allowText,
      allowPhoto: row.allowPhoto,
      maxChars: row.maxChars,
    },
    active: row.active,
    featured: row.featured,
    sortOrder: row.sortOrder,
    version: row.version,
    updatedBy: opt(row.updatedBy),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** Columns for a create or full update, from the document shape. */
export function productColumns(
  doc: Omit<ProductDoc, "_id" | "version" | "createdAt" | "updatedAt" | "updatedBy">,
) {
  return {
    slug: doc.slug,
    category: doc.category,
    nameAr: doc.name.ar,
    nameEn: doc.name.en,
    descriptionAr: doc.description.ar,
    descriptionEn: doc.description.en,
    price: doc.price,
    compareAtPrice: doc.compareAtPrice ?? null,
    images: doc.images,
    imageMeta: (doc.imageMeta ?? undefined) as ProductImageMetaDoc[] | undefined,
    variants: doc.variants,
    stock: doc.stock,
    isCustomizable: doc.isCustomizable,
    allowText: doc.customization.allowText,
    allowPhoto: doc.customization.allowPhoto,
    maxChars: doc.customization.maxChars,
    active: doc.active,
    featured: doc.featured,
    sortOrder: doc.sortOrder,
  };
}

/**
 * Adds `delta` to the stock of one variant value that tracks stock. Returns the new
 * groups, or null when the value is missing, has no stock count, or would go below zero.
 */
export function adjustVariantStock(
  variants: ProductVariantGroupDoc[],
  type: ProductVariantType,
  key: string,
  delta: number,
): ProductVariantGroupDoc[] | null {
  let changed = false;
  const next = variants.map((group) => {
    if (group.type !== type) return group;
    return {
      ...group,
      values: group.values.map((value) => {
        if (value.key !== key || typeof value.stock !== "number") return value;
        const stock = value.stock + delta;
        if (stock < 0) return value;
        changed = true;
        return { ...value, stock };
      }),
    };
  });
  return changed ? next : null;
}
