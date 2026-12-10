import { syncCartPhotos } from "./photo-store";
import type { CartItem } from "@/shared/types/cart";

const STORAGE_KEY = "ser-cart-v2";
const EMPTY: CartItem[] = [];

type Listener = () => void;
const listeners = new Set<Listener>();

let cachedRaw: string | null = null;
let cachedItems: CartItem[] = EMPTY;

function isCustomization(value: unknown): boolean {
  if (value === undefined) return true;
  if (typeof value !== "object" || value === null) return false;
  const c = value as { type?: unknown; text?: unknown; photoId?: unknown };
  return (
    (c.type === "text" && typeof c.text === "string") ||
    (c.type === "photo" && typeof c.photoId === "string")
  );
}

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== "object" || value === null) return false;
  const item = value as Partial<CartItem>;
  return (
    typeof item.id === "string" &&
    typeof item.productId === "string" &&
    typeof item.unitPrice === "number" &&
    typeof item.quantity === "number" &&
    item.name !== null &&
    typeof item.name === "object" &&
    isCustomization(item.customization)
  );
}

/** Stable-reference snapshot (required by useSyncExternalStore). */
export function getCartSnapshot(): CartItem[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return cachedItems;
  }
  if (raw === cachedRaw) return cachedItems;

  cachedRaw = raw;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cachedItems = Array.isArray(parsed) ? parsed.filter(isCartItem) : EMPTY;
  } catch {
    cachedItems = EMPTY;
  }
  return cachedItems;
}

/** Server and first client render both see an empty cart (no hydration mismatch). */
export function getServerCartSnapshot(): CartItem[] {
  return EMPTY;
}

export function subscribeToCart(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      const items = getCartSnapshot();
      syncCartPhotos(
        items.flatMap((item) =>
          item.customization?.type === "photo" ? [item.customization.photoId] : [],
        ),
      );
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function writeCart(items: CartItem[]): void {
  syncCartPhotos(
    items.flatMap((item) =>
      item.customization?.type === "photo" ? [item.customization.photoId] : [],
    ),
  );
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Storage full or unavailable (e.g. private mode): keep working in memory.
    cachedRaw = null;
    cachedItems = items;
  }
  listeners.forEach((listener) => listener());
}
