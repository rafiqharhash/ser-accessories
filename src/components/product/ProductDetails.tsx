"use client";

import { useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useCart } from "@/components/cart/CartProvider";
import { Badge, Button, useToast } from "@/components/ui";
import { localize, LOW_STOCK_THRESHOLD, discountPercent } from "@/lib/format";
import type { CartCustomization } from "@/types/cart";
import type { ColorKey, MaterialKey, Product } from "@/types/product";
import { CustomizationEditor } from "./CustomizationEditor";
import { OptionGroup } from "./OptionGroup";
import { Price } from "./Price";
import { ProductGallery } from "./ProductGallery";
import { QuantityStepper } from "./QuantityStepper";

export function ProductDetails({ product }: { product: Product }) {
  const t = useTranslations("Product");
  const tm = useTranslations("Materials");
  const tc = useTranslations("Colors");
  const tCard = useTranslations("Card");
  const locale = useLocale();
  const { addItem } = useCart();
  const { toast } = useToast();
  const uid = useId();

  const { variants } = product;
  const [size, setSize] = useState<string | undefined>(variants.sizes[0]);
  const [material, setMaterial] = useState<MaterialKey | undefined>(
    variants.materials[0],
  );
  const [color, setColor] = useState<ColorKey | undefined>(variants.colors[0]);
  const [quantity, setQuantity] = useState(1);
  const [customization, setCustomization] = useState<CartCustomization>({});

  const name = localize(product.name, locale);
  const soldOut = product.stock <= 0;
  const lowStock = !soldOut && product.stock <= LOW_STOCK_THRESHOLD;
  const percent = discountPercent(product.price, product.compareAtPrice);

  function addToCart() {
    addItem({
      productId: product.id,
      slug: product.slug,
      name: product.name,
      image: product.images[0],
      unitPrice: product.price,
      quantity,
      size,
      material,
      color,
      customization:
        customization.text || customization.photo ? customization : undefined,
      maxQuantity: product.stock,
    });
    toast(t("added"), "success");
  }

  return (
    <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
      <ProductGallery images={product.images} name={name} soldOut={soldOut} />

      <div className="space-y-8">
        <div className="space-y-4">
          <h1 className="text-3xl leading-tight sm:text-4xl">{name}</h1>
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

        {product.isCustomizable && (
          <CustomizationEditor
            config={product.customization}
            value={customization}
            onChange={setCustomization}
          />
        )}

        <div className="flex flex-wrap items-end gap-4">
          <div>
            <p className="mb-3 text-sm tracking-wide text-gold-light">{t("quantity")}</p>
            <QuantityStepper
              value={quantity}
              max={Math.max(product.stock, 1)}
              onChange={setQuantity}
              label={t("quantity")}
              increaseLabel={t("increase")}
              decreaseLabel={t("decrease")}
            />
          </div>
          <Button
            size="lg"
            className="flex-1 sm:min-w-56 sm:flex-none"
            disabled={soldOut}
            onClick={addToCart}
          >
            {soldOut ? t("outOfStock") : t("addToCart")}
          </Button>
        </div>
      </div>
    </div>
  );
}
