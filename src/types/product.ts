/**
 * Product shape shared by the mock data (Phase 2) and the future Mongoose
 * model (Phase 3). The UI only depends on this type.
 */
export type LocalizedText = { ar: string; en: string };

export type ProductCategory = "ring" | "bracelet";

/** Keys are translated under the `Materials` / `Colors` message namespaces. */
export type MaterialKey = "goldPlated" | "silver" | "roseGold" | "steel";
export type ColorKey = "black" | "brown" | "tan" | "white" | "burgundy";

export interface ProductVariants {
  /** Language-neutral labels, e.g. "7" or "17 cm". */
  sizes: string[];
  materials: MaterialKey[];
  colors: ColorKey[];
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
  variants: ProductVariants;
  stock: number;
  isCustomizable: boolean;
  customization: ProductCustomization;
  /** Extra (not in the original spec): drives the home featured grid. */
  isFeatured?: boolean;
  /** ISO date; Mongoose `timestamps` will provide this. */
  createdAt: string;
}
