import { getPhotoUrl } from "./photo-store";
import type { CartCustomization, CartItem } from "@/shared/types/cart";
import type { ProductCustomization } from "@/shared/types/product";

/** Editor state for one personalised piece. */
export interface Draft {
  type: "text" | "photo";
  text: string;
  photoId?: string;
}

export function emptyDraft(config: ProductCustomization): Draft {
  return { type: config.allowText ? "text" : "photo", text: "" };
}

export function isDraftEmpty(draft: Draft): boolean {
  return draft.text.trim().length === 0 && !draft.photoId;
}

export function isDraftValid(draft: Draft, config: ProductCustomization): boolean {
  if (draft.type === "text") {
    const length = draft.text.trim().length;
    return length > 0 && length <= config.maxChars;
  }
  return Boolean(draft.photoId && getPhotoUrl(draft.photoId));
}

export function draftToCustomization(
  draft: Draft,
  config: ProductCustomization,
): CartCustomization | undefined {
  if (!isDraftValid(draft, config)) return undefined;
  return draft.type === "text"
    ? { type: "text", text: draft.text.trim() }
    : { type: "photo", photoId: draft.photoId as string };
}

/** True when a cart line references a photo that no longer exists in memory (e.g. after reload). */
export function isPhotoLost(item: CartItem): boolean {
  return item.customization?.type === "photo" && !getPhotoUrl(item.customization.photoId);
}

export const MAX_DIFFERENT_DESIGNS = 10;
