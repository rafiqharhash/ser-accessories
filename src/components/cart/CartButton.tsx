"use client";

import { useLocale, useTranslations } from "next-intl";
import { useCart } from "@/components/cart/CartProvider";

export function CartButton() {
  const t = useTranslations("Header");
  const { count, openCart } = useCart();

  return (
    <button
      type="button"
      onClick={openCart}
      aria-label={t("cart")}
      className="relative flex size-11 items-center justify-center text-gold transition-colors duration-300 hover:text-gold-light"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 8h14l-1 12H6L5 8Z" />
        <path d="M9 8V6a3 3 0 0 1 6 0v2" />
      </svg>
      {count > 0 && <CountBadge count={count} />}
    </button>
  );
}

function CountBadge({ count }: { count: number }) {
  const locale = useLocale();
  return (
    <span className="absolute -end-0.5 -top-0.5 flex min-w-5.5 items-center justify-center rounded-full bg-gold px-1.5 text-small leading-5 font-bold text-ink">
      {new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en").format(count)}
    </span>
  );
}
