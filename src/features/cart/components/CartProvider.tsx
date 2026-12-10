"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  getCartSnapshot,
  getServerCartSnapshot,
  subscribeToCart,
  writeCart,
} from "@/client/cart-store";
import type { CartItem } from "@/shared/types/cart";

export type NewCartItem = Omit<CartItem, "id" | "quantity"> & { quantity?: number };

interface CartContextValue {
  items: CartItem[];
  count: number;
  subtotal: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: NewCartItem) => void;
  /** Adds several lines in one write (used by "different design for each"). */
  addItems: (items: NewCartItem[]) => void;
  setQuantity: (id: string, quantity: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function lineId(item: NewCartItem): string {
  // Customized lines are always unique; plain lines merge by variant.
  if (item.customization) {
    return `${item.productId}:custom:${crypto.randomUUID()}`;
  }
  return [item.productId, item.size, item.material, item.color].join(":");
}

export function CartProvider({ children }: { children: ReactNode }) {
  const items = useSyncExternalStore(
    subscribeToCart,
    getCartSnapshot,
    getServerCartSnapshot,
  );
  const [isOpen, setIsOpen] = useState(false);

  const addItems = useCallback((newItems: NewCartItem[]) => {
    let next = [...getCartSnapshot()];
    for (const item of newItems) {
      const id = lineId(item);
      const quantity = item.quantity ?? 1;
      const index = next.findIndex((line) => line.id === id);
      if (index >= 0) {
        const line = next[index];
        next[index] = {
          ...line,
          quantity: Math.min(line.maxQuantity, line.quantity + quantity),
        };
      } else {
        next = [...next, { ...item, id, quantity: Math.min(item.maxQuantity, quantity) }];
      }
    }
    writeCart(next);
    setIsOpen(true);
  }, []);

  const addItem = useCallback((item: NewCartItem) => addItems([item]), [addItems]);

  const setQuantity = useCallback((id: string, quantity: number) => {
    const current = getCartSnapshot();
    writeCart(
      current
        .map((line) =>
          line.id === id
            ? { ...line, quantity: Math.min(line.maxQuantity, quantity) }
            : line,
        )
        .filter((line) => line.quantity > 0),
    );
  }, []);

  const removeItem = useCallback((id: string) => {
    writeCart(getCartSnapshot().filter((line) => line.id !== id));
  }, []);

  const clearCart = useCallback(() => {
    writeCart([]);
    setIsOpen(false);
  }, []);

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count: items.reduce((sum, line) => sum + line.quantity, 0),
      subtotal: items.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0),
      isOpen,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      addItem,
      addItems,
      setQuantity,
      removeItem,
      clearCart,
    }),
    [items, isOpen, addItem, addItems, setQuantity, removeItem, clearCart],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within <CartProvider>");
  return context;
}
