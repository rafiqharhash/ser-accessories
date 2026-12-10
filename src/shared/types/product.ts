/**
 * Product shape shared by the database serializer (Phase 3) and storefront UI.
 * Keeping `variants` in `{ sizes, materials, colors }` keeps Phase 2 UI untouched.
 */
export type LocalizedText = { ar: string; en: string };

export const PRODUCT_CATEGORIES = ["bag", "wallet", "accessory"] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

/** Keys are translated under the `Materials` / `Colors` message namespaces. */
export const MATERIAL_KEYS = ["fullGrain", "vegTan", "pebbled", "suede"] as const;
export type MaterialKey = (typeof MATERIAL_KEYS)[number];
export const COLOR_KEYS = ["tan", "cognac", "espresso", "black", "burgundy"] as const;
export type ColorKey = (typeof COLOR_KEYS)[number];

export type ProductVariantType = "size" | "material" | "color";

export interface ProductVariantValue {
  key: string;
  label: LocalizedText;
  priceDelta?: number;
  stock?: number;
}

export interface ProductVariantGroup {
  type: ProductVariantType;
  values: ProductVariantValue[];
}

export interface ProductVariants {
  /** Language-neutral labels, e.g. "S" or "28 cm". */
  sizes: string[];
  materials: MaterialKey[];
  colors: ColorKey[];
}

export interface ProductImageMeta {
  url: string;
  key?: string;
  alt?: LocalizedText;
}

export interface ProductCustomization {
  allowText: boolean;
  allowPhoto: boolean;
  maxChars: number;
}

export interface Product {
  id: string;
  slug: string;
  category: ProductCategory;
  name: LocalizedText;
  description: LocalizedText;
  /** Price in EGP (whole pounds). */
  price: number;
  compareAtPrice?: number;
  /** Public image paths; the first is the primary image. */
  images: string[];
  imageMeta?: ProductImageMeta[];
  variants: ProductVariants;
  variantGroups?: ProductVariantGroup[];
  stock: number;
  isCustomizable: boolean;
  customization: ProductCustomization;
  active?: boolean;
  /** Drives the home featured grid. */
  isFeatured?: boolean;
  sortOrder?: number;
  /** ISO date string. */
  createdAt: string;
}
