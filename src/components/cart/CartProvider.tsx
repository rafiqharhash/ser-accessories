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
} from "@/lib/cart-store";
import type { CartItem } from "@/types/cart";

export type NewCartItem = Omit<CartItem, "id" | "quantity"> & { quantity?: number };

interface CartContextValue {
  items: CartItem[];
  count: number;
  subtotal: number;
  isOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  addItem: (item: NewCartItem) => void;
  setQuantity: (id: string, quantity: number) => void;
  removeItem: (id: string) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function lineId(item: NewCartItem): string {
  // Customized lines are always unique; plain lines merge by variant.
  if (item.customization?.text || item.customization?.photo) {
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

  const addItem = useCallback((item: NewCartItem) => {
    const current = getCartSnapshot();
    const id = lineId(item);
    const quantity = item.quantity ?? 1;
    const existing = current.find((line) => line.id === id);
    if (existing) {
      writeCart(
        current.map((line) =>
          line.id === id
            ? { ...line, quantity: Math.min(line.maxQuantity, line.quantity + quantity) }
            : line,
        ),
      );
    } else {
      writeCart([
        ...current,
        { ...item, id, quantity: Math.min(item.maxQuantity, quantity) },
      ]);
    }
    setIsOpen(true);
  }, []);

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

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      count: items.reduce((sum, line) => sum + line.quantity, 0),
      subtotal: items.reduce((sum, line) => sum + line.quantity * line.unitPrice, 0),
      isOpen,
      openCart: () => setIsOpen(true),
      closeCart: () => setIsOpen(false),
      addItem,
      setQuantity,
      removeItem,
    }),
    [items, isOpen, addItem, setQuantity, removeItem],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within <CartProvider>");
  return context;
}
