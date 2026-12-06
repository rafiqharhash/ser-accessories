import type { LocalizedText } from "@/types/product";

export function localize(text: LocalizedText, locale: string): string {
  return locale === "ar" ? text.ar : text.en;
}

export function formatPrice(value: number, locale: string): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", {
    style: "currency",
    currency: "EGP",
    maximumFractionDigits: 0,
  }).format(value);
}

export function discountPercent(price: number, compareAtPrice?: number): number {
  if (!compareAtPrice || compareAtPrice <= price) return 0;
  return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
}

export const LOW_STOCK_THRESHOLD = 5;
