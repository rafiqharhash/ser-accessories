"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useCart } from "@/components/cart/CartProvider";
import { QuantityStepper } from "@/components/product/QuantityStepper";
import { Button, buttonStyles, Drawer } from "@/components/ui";
import { LensPreview } from "@/components/ui/LensPreview";
import { Link } from "@/i18n/navigation";
import { formatPrice, localize } from "@/lib/format";

export function CartDrawer() {
  const t = useTranslations("Cart");
  const tp = useTranslations("Product.customize");
  const tm = useTranslations("Materials");
  const tc = useTranslations("Colors");
  const tProduct = useTranslations("Product");
  const locale = useLocale();
  const { items, count, subtotal, isOpen, closeCart, setQuantity, removeItem } =
    useCart();

  return (
    <Drawer
      open={isOpen}
      onClose={closeCart}
      title={t("title")}
      closeLabel={t("close")}
      footer={
        items.length > 0 && (
          <div className="space-y-4">
            <div className="flex items-baseline justify-between">
              <span className="text-cream/80">{t("subtotal")}</span>
              <span className="font-heading text-xl text-gold-light">
                {formatPrice(subtotal, locale)}
              </span>
            </div>
            <p className="text-sm text-muted">{t("shippingNote")}</p>
            {/* Checkout is built in Phase 4 */}
            <Button size="lg" className="w-full">
              {t("checkout")}
            </Button>
          </div>
        )
      }
    >
      {items.length === 0 ? (
        <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="size-12 text-gold/60"
            fill="none"
            stroke="currentColor"
            strokeWidth="1"
          >
            <path d="M5 8h14l-1 12H6L5 8Z" />
            <path d="M9 8V6a3 3 0 0 1 6 0v2" />
          </svg>
          <h3 className="text-lg text-gold-light">{t("empty.title")}</h3>
          <p className="text-cream/70">{t("empty.text")}</p>
          <Link
            href="/shop"
            onClick={closeCart}
            className={buttonStyles("outline", "md")}
          >
            {t("empty.cta")}
          </Link>
        </div>
      ) : (
        <>
          <p className="mb-4 text-sm text-muted">{t("items", { count })}</p>
          <ul aria-label={t("lineItems")} className="divide-y divide-gold/15">
            {items.map((item) => {
              const name = localize(item.name, locale);
              const custom = item.customization;
              const details = [
                item.size,
                item.material && tm(item.material),
                item.color && tc(item.color),
              ].filter(Boolean);
              return (
                <li key={item.id} className="flex gap-4 py-5">
                  <Link
                    href={`/product/${item.slug}`}
                    onClick={closeCart}
                    className="relative block size-24 shrink-0 overflow-hidden border border-gold/25"
                  >
                    <Image
                      src={item.image}
                      alt={name}
                      fill
                      sizes="96px"
                      className="object-cover"
                    />
                  </Link>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-base leading-snug text-cream">{name}</h3>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={t("remove", { name })}
                        className="text-muted transition-colors duration-300 hover:text-gold"
                      >
                        <svg
                          aria-hidden="true"
                          viewBox="0 0 20 20"
                          className="size-4"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        >
                          <path d="m4 4 12 12M16 4 4 16" strokeLinecap="round" />
                        </svg>
                      </button>
                    </div>
                    {details.length > 0 && (
                      <p className="text-sm text-muted">{details.join(" · ")}</p>
                    )}
                    {(custom?.text || custom?.photo) && (
                      <div className="flex items-center gap-3">
                        <LensPreview
                          text={custom.text}
                          photo={custom.photo}
                          alt={tp("previewAlt")}
                          className="max-w-32"
                        />
                        <p className="text-xs text-gold-light">
                          {custom.text
                            ? tp("summaryText", { text: custom.text })
                            : tp("summaryPhoto")}
                        </p>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-3 pt-1">
                      <QuantityStepper
                        value={item.quantity}
                        max={item.maxQuantity}
                        min={0}
                        size="sm"
                        onChange={(next) => setQuantity(item.id, next)}
                        label={t("quantityFor", { name })}
                        increaseLabel={tProduct("increase")}
                        decreaseLabel={tProduct("decrease")}
                      />
                      <span className="text-gold-light">
                        {formatPrice(item.unitPrice * item.quantity, locale)}
                      </span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Drawer>
  );
}
