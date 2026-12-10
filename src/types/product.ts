/**
 * Product shape shared by the database serializer (Phase 3) and storefront UI.
 * Keeping `variants` in `{ sizes, materials, colors }` keeps Phase 2 UI untouched.
 */
export type LocalizedText = { ar: string; en: string };

export type ProductCategory = "ring" | "bracelet";

/** Keys are translated under the `Materials` / `Colors` message namespaces. */
export type MaterialKey = "goldPlated" | "silver" | "roseGold" | "steel";
export type ColorKey = "black" | "brown" | "tan" | "white" | "burgundy";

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
  /** Language-neutral labels, e.g. "7" or "17 cm". */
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
