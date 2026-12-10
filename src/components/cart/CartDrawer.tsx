"use client";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { useCart } from "@/components/cart/CartProvider";
import { QuantityStepper } from "@/components/product/QuantityStepper";
import { Badge, buttonStyles, Drawer, LensPreview } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { isPhotoLost } from "@/lib/customization";
import { formatPrice, localize } from "@/lib/format";
import { isApiMediaUrl } from "@/lib/image";
import { getPhotoUrl } from "@/lib/photo-store";
import type { CartItem } from "@/types/cart";

type CartEntry =
  | { kind: "single"; item: CartItem }
  | { kind: "group"; groupId: string; items: CartItem[] };

function groupCartItems(items: CartItem[]): CartEntry[] {
  const groups = new Map<string, CartItem[]>();
  const entries: CartEntry[] = [];

  for (const item of items) {
    if (!item.groupId) {
      entries.push({ kind: "single", item });
      continue;
    }
    let list = groups.get(item.groupId);
    if (!list) {
      list = [];
      groups.set(item.groupId, list);
      entries.push({ kind: "group", groupId: item.groupId, items: list });
    }
    list.push(item);
  }

  return entries.map((entry) =>
    entry.kind === "group" && entry.items.length === 1
      ? { kind: "single", item: entry.items[0] }
      : entry,
  );
}

function RemoveIcon() {
  return (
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
  );
}

export function CartDrawer() {
  const t = useTranslations("Cart");
  const tp = useTranslations("Product.customize");
  const tm = useTranslations("Materials");
  const tc = useTranslations("Colors");
  const tProduct = useTranslations("Product");
  const locale = useLocale();
  const { items, count, subtotal, isOpen, closeCart, setQuantity, removeItem } =
    useCart();

  const entries = groupCartItems(items);
  const hasLostPhotos = items.some(isPhotoLost);

  function renderCustomization(item: CartItem) {
    const custom = item.customization;
    if (!custom) return null;

    if (isPhotoLost(item)) {
      return (
        <div
          role="status"
          className="space-y-1.5 border border-amber-400/40 bg-ink/60 px-3 py-2 text-small text-amber-200"
        >
          <p>{t("photoLostItem")}</p>
          <Link
            href={`/product/${item.slug}`}
            onClick={closeCart}
            className="inline-block text-gold underline underline-offset-4 transition-colors hover:text-gold-light"
          >
            {t("reuploadLink")}
          </Link>
        </div>
      );
    }

    const photoUrl = custom.type === "photo" ? getPhotoUrl(custom.photoId) : undefined;
    const text = custom.type === "text" ? custom.text : undefined;

    return (
      <div className="flex items-center gap-3">
        <LensPreview
          text={text}
          photo={photoUrl}
          alt={tp("previewAlt")}
          className="max-w-32"
        />
        <p className="text-small text-gold-light">
          {text ? tp("summaryText", { text }) : tp("summaryPhoto")}
        </p>
      </div>
    );
  }

  function variantSummary(item: CartItem): string {
    return [item.size, item.material && tm(item.material), item.color && tc(item.color)]
      .filter(Boolean)
      .join(" · ");
  }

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
            <Link
              href="/checkout"
              onClick={closeCart}
              className={buttonStyles("primary", "lg", "w-full")}
            >
              {t("checkout")}
            </Link>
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
          {hasLostPhotos && (
            <div
              role="alert"
              className="mb-4 border border-amber-400/50 bg-amber-400/10 px-4 py-3 text-small leading-relaxed text-amber-200"
            >
              {t("photoLostBanner")}
            </div>
          )}

          <p className="mb-4 text-sm text-muted">{t("items", { count })}</p>
          <ul aria-label={t("lineItems")} className="divide-y divide-gold/15">
            {entries.map((entry) => {
              if (entry.kind === "single") {
                const { item } = entry;
                const name = localize(item.name, locale);
                const details = variantSummary(item);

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
                        loading="lazy"
                        unoptimized={isApiMediaUrl(item.image)}
                        sizes="96px"
                        className="object-cover"
                      />
                    </Link>
                    <div className="min-w-0 flex-1 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base leading-snug text-cream">{name}</h3>
                          {item.designNumber !== undefined && (
                            <Badge variant="outline">
                              {t("designLabel", { number: item.designNumber })}
                            </Badge>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.id)}
                          aria-label={t("remove", { name })}
                          className="-me-2 -mt-2 flex size-11 shrink-0 items-center justify-center text-muted transition-colors duration-300 hover:text-gold"
                        >
                          <RemoveIcon />
                        </button>
                      </div>
                      {details && <p className="text-sm text-muted">{details}</p>}
                      {renderCustomization(item)}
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
              }

              const head = entry.items[0];
              const name = localize(head.name, locale);
              const details = variantSummary(head);
              const groupSubtotal = entry.items.reduce(
                (sum, line) => sum + line.unitPrice * line.quantity,
                0,
              );

              return (
                <li key={entry.groupId} className="py-5">
                  <div className="flex gap-4">
                    <Link
                      href={`/product/${head.slug}`}
                      onClick={closeCart}
                      className="relative block size-20 shrink-0 overflow-hidden border border-gold/25"
                    >
                      <Image
                        src={head.image}
                        alt={name}
                        fill
                        loading="lazy"
                        unoptimized={isApiMediaUrl(head.image)}
                        sizes="80px"
                        className="object-cover"
                      />
                    </Link>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-base leading-snug text-cream">{name}</h3>
                        <span className="text-sm text-gold-light">
                          {formatPrice(groupSubtotal, locale)}
                        </span>
                      </div>
                      {details && <p className="text-sm text-muted">{details}</p>}
                      <p className="text-small text-gold">
                        {t("groupCount", { count: entry.items.length })}
                      </p>
                    </div>
                  </div>

                  <ul className="mt-4 space-y-4 border-s border-gold/30 ps-4">
                    {entry.items.map((item, idx) => {
                      const number = item.designNumber ?? idx + 1;
                      const label = t("designLabel", { number });
                      return (
                        <li key={item.id} className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <Badge variant="outline">{label}</Badge>
                            <button
                              type="button"
                              onClick={() => removeItem(item.id)}
                              aria-label={t("remove", { name: `${name} ${label}` })}
                              className="-me-2 flex size-11 shrink-0 items-center justify-center text-muted transition-colors duration-300 hover:text-gold"
                            >
                              <RemoveIcon />
                            </button>
                          </div>
                          {renderCustomization(item)}
                          <div className="flex items-center justify-between gap-3 pt-1">
                            <QuantityStepper
                              value={item.quantity}
                              max={item.maxQuantity}
                              min={0}
                              size="sm"
                              onChange={(next) => setQuantity(item.id, next)}
                              label={t("quantityFor", { name: `${name} ${label}` })}
                              increaseLabel={tProduct("increase")}
                              decreaseLabel={tProduct("decrease")}
                            />
                            <span className="text-small font-semibold text-gold-light">
                              {formatPrice(item.unitPrice * item.quantity, locale)}
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Drawer>
  );
}
