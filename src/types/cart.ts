import type { ColorKey, LocalizedText, MaterialKey } from "@/types/product";

export interface CartCustomization {
  text?: string;
  /** Downscaled JPEG data URL; stays client-side until Phase 4. */
  photo?: string;
}

export interface CartItem {
  /** Unique line id (variant + customization aware). */
  id: string;
  productId: string;
  slug: string;
  name: LocalizedText;
  image: string;
  unitPrice: number;
  quantity: number;
  size?: string;
  material?: MaterialKey;
  color?: ColorKey;
  customization?: CartCustomization;
  /** Max purchasable quantity (product stock at time of adding). */
  maxQuantity: number;
}
