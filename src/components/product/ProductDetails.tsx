"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useCart } from "@/components/cart/CartProvider";
import { Badge, Button, Modal, useToast } from "@/components/ui";
import { cn } from "@/lib/cn";
import {
  draftToCustomization,
  emptyDraft,
  isDraftEmpty,
  isDraftValid,
  MAX_DIFFERENT_DESIGNS,
  type Draft,
} from "@/lib/customization";
import {
  discountPercent,
  formatPrice,
  localize,
  LOW_STOCK_THRESHOLD,
} from "@/lib/format";
import { setDraftPins } from "@/lib/photo-store";
import { useKeyboardOpen } from "@/lib/use-keyboard-open";
import type { ColorKey, MaterialKey, Product } from "@/types/product";
import { CustomizationEditor } from "./CustomizationEditor";
import { MultiCustomization } from "./MultiCustomization";
import { OptionGroup } from "./OptionGroup";
import { Price } from "./Price";
import { ProductGallery } from "./ProductGallery";
import { QuantityStepper } from "./QuantityStepper";

type PendingAction =
  | { kind: "lower"; nextQty: number; discarded: number }
  | { kind: "switchToSame"; nextQty?: number; discarded: number };

export function ProductDetails({ product }: { product: Product }) {
  const t = useTranslations("Product");
  const tCustomize = useTranslations("Product.customize");
  const tCommon = useTranslations("Common");
  const tm = useTranslations("Materials");
  const tc = useTranslations("Colors");
  const tCard = useTranslations("Card");
  const locale = useLocale();
  const keyboardOpen = useKeyboardOpen();
  const { addItem, addItems } = useCart();
  const { toast } = useToast();
  const uid = useId();
  const customizerRef = useRef<HTMLDivElement>(null);

  const { variants } = product;
  const [size, setSize] = useState<string | undefined>(variants.sizes[0]);
  const [material, setMaterial] = useState<MaterialKey | undefined>(
    variants.materials[0],
  );
  const [color, setColor] = useState<ColorKey | undefined>(variants.colors[0]);
  const [quantity, setQuantity] = useState(1);

  const [designMode, setDesignMode] = useState<"same" | "different">("same");
  const [drafts, setDrafts] = useState<Draft[]>(() => [
    emptyDraft(product.customization),
  ]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [limitHint, setLimitHint] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  // Pin active draft photos in memory so their object URLs stay valid while editing,
  // and release them when replaced, removed, or when leaving this page.
  useEffect(() => {
    setDraftPins(
      uid,
      drafts.flatMap((d) => (d.photoId ? [d.photoId] : [])),
    );
  }, [uid, drafts]);

  useEffect(() => {
    return () => setDraftPins(uid, []);
  }, [uid]);

  const name = localize(product.name, locale);
  const soldOut = product.stock <= 0;
  const lowStock = !soldOut && product.stock <= LOW_STOCK_THRESHOLD;
  const percent = discountPercent(product.price, product.compareAtPrice);

  const isDifferent =
    product.isCustomizable && quantity >= 2 && designMode === "different";
  const incompleteIndices = isDifferent
    ? drafts
        .map((draft, index) => (isDraftValid(draft, product.customization) ? -1 : index))
        .filter((index) => index >= 0)
    : [];

  function applyLowerQuantity(nextQty: number) {
    setDrafts((current) => current.slice(0, nextQty));
    setQuantity(nextQty);
    setActiveIndex((current) => Math.min(current, Math.max(nextQty - 1, 0)));
    if (nextQty === 1) setDesignMode("same");
    setLimitHint(false);
  }

  function applySwitchToSame(overrideQty?: number) {
    setDesignMode("same");
    setDrafts((current) => [current[0] ?? emptyDraft(product.customization)]);
    setActiveIndex(0);
    setLimitHint(false);
    if (overrideQty !== undefined) setQuantity(overrideQty);
  }

  function handleQuantityChange(nextQty: number) {
    if (!product.isCustomizable || designMode === "same") {
      setQuantity(nextQty);
      if (nextQty <= MAX_DIFFERENT_DESIGNS) setLimitHint(false);
      return;
    }

    if (nextQty > MAX_DIFFERENT_DESIGNS) {
      setLimitHint(true);
      return;
    }

    setLimitHint(false);
    if (nextQty > quantity) {
      setDrafts((current) => [
        ...current,
        ...Array.from({ length: Math.max(0, nextQty - current.length) }, () =>
          emptyDraft(product.customization),
        ),
      ]);
      setQuantity(nextQty);
      return;
    }

    if (nextQty < quantity) {
      const discarded = drafts.slice(nextQty).filter((d) => !isDraftEmpty(d)).length;
      if (discarded > 0) {
        setPendingAction({ kind: "lower", nextQty, discarded });
      } else {
        applyLowerQuantity(nextQty);
      }
    }
  }

  function handleModeChange(nextMode: "same" | "different", overrideQty?: number) {
    if (nextMode === designMode && overrideQty === undefined) return;

    if (nextMode === "different") {
      if (quantity > MAX_DIFFERENT_DESIGNS) {
        setLimitHint(true);
        return;
      }
      setDrafts((current) => {
        const first = current[0] ?? emptyDraft(product.customization);
        return [
          first,
          ...Array.from({ length: Math.max(0, quantity - 1) }, () =>
            emptyDraft(product.customization),
          ),
        ];
      });
      setDesignMode("different");
      setActiveIndex(0);
      setLimitHint(false);
      return;
    }

    const discarded = drafts.slice(1).filter((d) => !isDraftEmpty(d)).length;
    if (discarded > 0) {
      setPendingAction({ kind: "switchToSame", nextQty: overrideQty, discarded });
    } else {
      applySwitchToSame(overrideQty);
    }
  }

  function confirmPendingAction() {
    if (!pendingAction) return;
    if (pendingAction.kind === "lower") {
      applyLowerQuantity(pendingAction.nextQty);
    } else {
      applySwitchToSame(pendingAction.nextQty);
    }
    setPendingAction(null);
  }

  function updateDraft(index: number, next: Draft) {
    setDrafts((current) => current.map((item, i) => (i === index ? next : item)));
  }

  function jumpToBracelet(index: number) {
    setActiveIndex(index);
    customizerRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function addToCart() {
    const shared = {
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.images[0],
      unitPrice: product.price,
      size,
      material,
      color,
      maxQuantity: product.stock,
    };

    if (isDifferent) {
      const groupId = crypto.randomUUID();
      addItems(
        drafts.slice(0, quantity).map((draft, index) => ({
          ...shared,
          quantity: 1,
          groupId,
          designNumber: index + 1,
          customization: draftToCustomization(draft, product.customization),
        })),
      );
    } else {
      addItem({
        ...shared,
        quantity,
        customization: product.isCustomizable
          ? draftToCustomization(drafts[0], product.customization)
          : undefined,
      });
    }
    toast(t("added"), "success");
  }

  const quantityControl = (
    <div>
      <p className="mb-3 type-label text-gold-light">{t("quantity")}</p>
      <QuantityStepper
        value={quantity}
        max={Math.max(product.stock, 1)}
        onChange={handleQuantityChange}
        label={t("quantity")}
        increaseLabel={t("increase")}
        decreaseLabel={t("decrease")}
      />
    </div>
  );

  const addDisabled = soldOut || incompleteIndices.length > 0;

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
      <ProductGallery images={product.images} name={name} soldOut={soldOut} />

      <div className="space-y-8">
        <div className="space-y-4">
          <h1 className="text-section leading-tight font-bold">{name}</h1>
          <Price
            price={product.price}
            compareAtPrice={product.compareAtPrice}
            size="lg"
            showBadge
          />
          {percent > 0 && (
            <span className="sr-only">{tCard("discount", { percent })}</span>
          )}
          <div>
            {soldOut ? (
              <Badge variant="danger">{t("outOfStock")}</Badge>
            ) : lowStock ? (
              <Badge variant="outline">{t("lowStock", { count: product.stock })}</Badge>
            ) : (
              <Badge variant="success">{t("inStock")}</Badge>
            )}
          </div>
        </div>

        <p className="text-cream/80">{localize(product.description, locale)}</p>

        <div className="gold-line opacity-50" />

        {variants.sizes.length > 0 && (
          <OptionGroup
            name={`${uid}-size`}
            label={t("size")}
            value={size}
            onChange={setSize}
            options={variants.sizes.map((value) => ({ value, label: value }))}
          />
        )}
        {variants.materials.length > 0 && (
          <OptionGroup
            name={`${uid}-material`}
            label={t("material")}
            value={material}
            onChange={setMaterial}
            options={variants.materials.map((value) => ({ value, label: tm(value) }))}
          />
        )}
        {variants.colors.length > 0 && (
          <OptionGroup
            name={`${uid}-color`}
            label={t("color")}
            value={color}
            onChange={setColor}
            options={variants.colors.map((value) => ({ value, label: tc(value) }))}
          />
        )}

        {product.isCustomizable ? (
          <>
            {quantityControl}

            <div ref={customizerRef} className="space-y-4">
              {quantity >= 2 && (
                <div className="space-y-3">
                  <div
                    role="group"
                    aria-label={tCustomize("designMode")}
                    className="grid grid-cols-1 border border-gold/30 sm:grid-cols-2"
                  >
                    <button
                      type="button"
                      aria-pressed={designMode === "same"}
                      onClick={() => handleModeChange("same")}
                      className={cn(
                        "min-h-11 px-4 py-2.5 text-sm transition-colors duration-300",
                        designMode === "same"
                          ? "bg-gold/15 text-gold-light"
                          : "text-cream/75 hover:text-gold",
                      )}
                    >
                      {tCustomize("sameForAll", { count: quantity })}
                    </button>
                    <button
                      type="button"
                      aria-pressed={designMode === "different"}
                      disabled={quantity > MAX_DIFFERENT_DESIGNS}
                      onClick={() => handleModeChange("different")}
                      className={cn(
                        "min-h-11 border-t border-gold/30 px-4 py-2.5 text-sm transition-colors duration-300 sm:border-s sm:border-t-0",
                        "disabled:pointer-events-none disabled:opacity-40",
                        designMode === "different"
                          ? "bg-gold/15 text-gold-light"
                          : "text-cream/75 hover:text-gold",
                      )}
                    >
                      {tCustomize("differentForEach")}
                    </button>
                  </div>

                  {designMode === "same" && quantity > MAX_DIFFERENT_DESIGNS && (
                    <p
                      role="status"
                      className="border border-gold/30 bg-charcoal px-4 py-3 text-sm text-cream/85"
                    >
                      {tCustomize("maxDifferentHint", {
                        max: MAX_DIFFERENT_DESIGNS,
                        count: quantity,
                      })}
                    </p>
                  )}

                  {designMode === "different" && limitHint && (
                    <div
                      role="status"
                      className="flex flex-wrap items-center justify-between gap-3 border border-gold/40 bg-charcoal px-4 py-3 text-sm text-cream/90"
                    >
                      <p>
                        {tCustomize("maxDifferentExceeded", {
                          max: MAX_DIFFERENT_DESIGNS,
                        })}
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          handleModeChange("same", Math.min(product.stock, quantity + 1))
                        }
                      >
                        {tCustomize("switchToSame")}
                      </Button>
                    </div>
                  )}
                </div>
              )}

              {isDifferent ? (
                <MultiCustomization
                  config={product.customization}
                  drafts={drafts}
                  activeIndex={activeIndex}
                  onSelectIndex={setActiveIndex}
                  onChangeDraft={updateDraft}
                  idPrefix={uid}
                />
              ) : (
                <CustomizationEditor
                  config={product.customization}
                  draft={drafts[0]}
                  onChange={(next) => updateDraft(0, next)}
                  idPrefix={uid}
                />
              )}
            </div>

            {incompleteIndices.length > 0 && (
              <div
                role="status"
                className="space-y-3 border border-gold/40 bg-charcoal px-4 py-3 text-sm"
              >
                <p className="text-cream/90">{tCustomize("incompletePrompt")}</p>
                <div className="flex flex-wrap gap-2">
                  {incompleteIndices.map((index) => (
                    <button
                      key={index}
                      type="button"
                      aria-label={tCustomize("jumpToBracelet", { number: index + 1 })}
                      onClick={() => jumpToBracelet(index)}
                      className="min-h-11 border border-gold/50 px-3.5 py-1.5 font-heading text-small font-semibold text-gold-light transition-colors hover:border-gold hover:bg-gold/10"
                    >
                      {tCustomize("designNumber", { number: index + 1 })}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <Button
              size="lg"
              className="w-full sm:w-auto sm:min-w-64"
              disabled={addDisabled}
              onClick={addToCart}
            >
              {soldOut ? t("outOfStock") : t("addToCart")}
            </Button>
          </>
        ) : (
          <div className="flex flex-wrap items-end gap-4">
            {quantityControl}
            <Button
              size="lg"
              className="flex-1 sm:min-w-56 sm:flex-none"
              disabled={addDisabled}
              onClick={addToCart}
            >
              {soldOut ? t("outOfStock") : t("addToCart")}
            </Button>
          </div>
        )}
      </div>

      <Modal
        open={pendingAction !== null}
        onClose={() => setPendingAction(null)}
        closeLabel={tCommon("close")}
        title={
          pendingAction?.kind === "lower"
            ? tCustomize("confirmDiscardLowerTitle")
            : tCustomize("confirmSwitchSameTitle")
        }
        footer={
          <>
            <Button variant="ghost" onClick={() => setPendingAction(null)}>
              {tCustomize("confirmCancelAction")}
            </Button>
            <Button onClick={confirmPendingAction}>
              {tCustomize("confirmDiscardAction")}
            </Button>
          </>
        }
      >
        {pendingAction?.kind === "lower"
          ? tCustomize("confirmDiscardLowerBody", {
              count: pendingAction.nextQty,
              discarded: pendingAction.discarded,
            })
          : pendingAction?.kind === "switchToSame"
            ? tCustomize("confirmSwitchSameBody", {
                discarded: pendingAction.discarded,
              })
            : null}
      </Modal>

      {/* Mobile sticky Add-to-Cart bar (hidden while on-screen keyboard is active) */}
      {!keyboardOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gold/30 bg-ink/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden print:hidden">
          <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate font-heading text-price font-semibold text-gold-light rtl:font-bold">
                {formatPrice(product.price * quantity, locale)}
              </p>
              {quantity > 1 && (
                <p className="text-small text-muted">
                  ×{" "}
                  {new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en").format(
                    quantity,
                  )}
                </p>
              )}
            </div>
            <Button
              size="md"
              className="min-w-40 shrink-0"
              disabled={addDisabled}
              onClick={addToCart}
            >
              {soldOut ? t("outOfStock") : t("addToCart")}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
