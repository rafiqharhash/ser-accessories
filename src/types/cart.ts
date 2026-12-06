import type { ColorKey, LocalizedText, MaterialKey } from "@/types/product";

/**
 * Photos are kept in memory (see `lib/photo-store.ts`); the cart only stores
 * a reference because Files cannot live in localStorage.
 */
export type CartCustomization =
  { type: "text"; text: string } | { type: "photo"; photoId: string; fileName?: string };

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
  /** Lines created together ("different design for each") share a group id. */
  groupId?: string;
  /** 1-based number of the design inside its group (shown as "#1"). */
  designNumber?: number;
  /** Max purchasable quantity (product stock at time of adding). */
  maxQuantity: number;
}
