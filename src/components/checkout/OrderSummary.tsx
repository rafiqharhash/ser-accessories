"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Input,
  LensPreview,
} from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { isPhotoLost } from "@/lib/customization";
import { formatPrice, localize } from "@/lib/format";
import { isApiMediaUrl } from "@/lib/image";
import { getPhotoUrl } from "@/lib/photo-store";
import type { CartItem } from "@/types/cart";

export interface PhotoUploadState {
  status: "idle" | "uploading" | "done" | "error";
  progress: number;
  error?: string;
}

export interface OrderSummaryProps {
  items: CartItem[];
  photoStatus: Record<string, PhotoUploadState>;
  onRetryPhoto?: (itemId: string) => void;
  subtotal: number;
  shippingFee: number;
  freeShippingThreshold?: number;
  discount: number;
  total: number;
  appliedCoupon?: { code: string; discount: number };
  onApplyCoupon: (code: string) => Promise<string | undefined>;
  onRemoveCoupon: () => void;
}

export function OrderSummary({
  items,
  photoStatus,
  onRetryPhoto,
  subtotal,
  shippingFee,
  freeShippingThreshold,
  discount,
  total,
  appliedCoupon,
  onApplyCoupon,
  onRemoveCoupon,
}: OrderSummaryProps) {
  const t = useTranslations("Checkout");
  const tCart = useTranslations("Cart");
  const tp = useTranslations("Product.customize");
  const tm = useTranslations("Materials");
  const tc = useTranslations("Colors");
  const locale = useLocale();

  const [couponInput, setCouponInput] = useState("");
  const [couponError, setCouponError] = useState<string>();
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  async function handleCouponSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = couponInput.trim();
    if (!trimmed) return;
    setCheckingCoupon(true);
    setCouponError(undefined);
    try {
      const err = await onApplyCoupon(trimmed);
      if (err) setCouponError(err);
      else setCouponInput("");
    } finally {
      setCheckingCoupon(false);
    }
  }

  const remainingForFree =
    freeShippingThreshold !== undefined && subtotal < freeShippingThreshold
      ? freeShippingThreshold - subtotal
      : 0;

  return (
    <Card className="sticky top-24">
      <CardHeader>
        <CardTitle>{t("summaryTitle")}</CardTitle>
      </CardHeader>
      <CardBody className="space-y-6 pb-6">
        <ul className="divide-y divide-gold/15">
          {items.map((item) => {
            const name = localize(item.name, locale);
            const details = [
              item.size,
              item.material && tm(item.material),
              item.color && tc(item.color),
            ]
              .filter(Boolean)
              .join(" · ");

            const custom = item.customization;
            const lost = isPhotoLost(item);
            const photoUrl =
              custom?.type === "photo" ? getPhotoUrl(custom.photoId) : undefined;
            const uploadState = photoStatus[item.id];

            return (
              <li key={item.id} className="space-y-3 py-4 first:pt-0">
                <div className="flex gap-3">
                  <div className="relative size-16 shrink-0 overflow-hidden border border-gold/25">
                    <Image
                      src={item.image}
                      alt={name}
                      fill
                      loading="lazy"
                      unoptimized={isApiMediaUrl(item.image)}
                      sizes="64px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="text-sm text-cream">{name}</p>
                        {item.designNumber !== undefined && (
                          <Badge variant="outline">
                            {tCart("designLabel", { number: item.designNumber })}
                          </Badge>
                        )}
                      </div>
                      <span className="shrink-0 text-sm text-gold-light">
                        {formatPrice(item.unitPrice * item.quantity, locale)}
                      </span>
                    </div>
                    <p className="text-small text-muted">
                      × {item.quantity}
                      {details ? ` · ${details}` : ""}
                    </p>
                  </div>
                </div>

                {custom && (
                  <div className="space-y-2 ps-2">
                    {lost ? (
                      <div className="border border-amber-400/40 bg-ink/70 px-3 py-2 text-small text-amber-200">
                        <p>{tCart("photoLostItem")}</p>
                        <Link
                          href={`/product/${item.slug}`}
                          className="mt-1 inline-block text-gold underline underline-offset-4"
                        >
                          {tCart("reuploadLink")}
                        </Link>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3">
                        <LensPreview
                          text={custom.type === "text" ? custom.text : undefined}
                          photo={photoUrl}
                          alt={tp("previewAlt")}
                          className="max-w-28"
                        />
                        <div className="space-y-1 text-small">
                          <p className="text-gold-light">
                            {custom.type === "text"
                              ? tp("summaryText", { text: custom.text })
                              : tp("summaryPhoto")}
                          </p>
                          {custom.type === "photo" && uploadState && (
                            <div className="space-y-1">
                              {uploadState.status === "uploading" && (
                                <p className="text-muted">
                                  {t("photoUploadProgress", {
                                    percent: uploadState.progress,
                                  })}
                                </p>
                              )}
                              {uploadState.status === "done" && (
                                <p className="text-emerald-300">{t("photoUploadDone")}</p>
                              )}
                              {uploadState.status === "error" && (
                                <div className="flex items-center gap-2">
                                  <p className="text-red-300">
                                    {uploadState.error ?? t("photoUploadFailed")}
                                  </p>
                                  {onRetryPhoto && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      onClick={() => onRetryPhoto(item.id)}
                                    >
                                      {t("retryUpload")}
                                    </Button>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <div className="gold-line opacity-50" />

        {/* Coupon section */}
        {appliedCoupon ? (
          <div className="flex items-center justify-between gap-3 border border-gold/40 bg-ink/60 px-3 py-2.5 text-sm">
            <span className="text-emerald-300">
              {t("couponApplied", {
                code: appliedCoupon.code,
                discount: formatPrice(appliedCoupon.discount, locale),
              })}
            </span>
            <Button variant="ghost" size="sm" onClick={onRemoveCoupon}>
              {t("removeCoupon")}
            </Button>
          </div>
        ) : (
          <form onSubmit={handleCouponSubmit} className="space-y-2">
            <div className="flex items-end gap-2">
              <Input
                label={t("couponLabel")}
                placeholder={t("couponPlaceholder")}
                autoComplete="off"
                autoCapitalize="characters"
                value={couponInput}
                onChange={(event) => {
                  setCouponInput(event.target.value);
                  setCouponError(undefined);
                }}
                error={couponError}
                className="uppercase"
              />
              <Button
                type="submit"
                variant="outline"
                disabled={checkingCoupon || couponInput.trim().length === 0}
                className="shrink-0"
              >
                {checkingCoupon ? t("applyingCoupon") : t("applyCoupon")}
              </Button>
            </div>
          </form>
        )}

        {freeShippingThreshold !== undefined && (
          <p className="border border-gold/25 bg-ink/50 px-3 py-2 text-small text-gold-light">
            {remainingForFree > 0
              ? t("freeShippingProgress", {
                  amount: formatPrice(remainingForFree, locale),
                })
              : t("freeShippingUnlocked")}
          </p>
        )}

        <div className="space-y-2 border-t border-gold/20 pt-4 text-sm">
          <div className="flex justify-between text-cream/80">
            <span>{t("subtotal")}</span>
            <span>{formatPrice(subtotal, locale)}</span>
          </div>
          <div className="flex justify-between text-cream/80">
            <span>{t("shipping")}</span>
            <span>
              {shippingFee === 0 ? t("freeShipping") : formatPrice(shippingFee, locale)}
            </span>
          </div>
          {discount > 0 && (
            <div className="flex justify-between text-emerald-300">
              <span>{t("discount")}</span>
              <span>−{formatPrice(discount, locale)}</span>
            </div>
          )}
          <div className="flex items-baseline justify-between border-t border-gold/25 pt-3">
            <span className="font-heading text-base text-cream">{t("total")}</span>
            <span className="font-heading text-2xl text-gold-light">
              {formatPrice(total, locale)}
            </span>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}
