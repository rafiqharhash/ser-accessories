"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useCart } from "@/components/cart/CartProvider";
import {
  Button,
  buttonStyles,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Input,
  Select,
  Textarea,
  useToast,
} from "@/components/ui";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { isPhotoLost } from "@/lib/customization";
import type { PublicSettingsDTO } from "@/lib/data/settings";
import type { ShippingZoneDTO } from "@/lib/data/shipping-zones";
import { formatPrice, localize } from "@/lib/format";
import { getPhotoFile } from "@/lib/photo-store";
import {
  calculateOrderTotals,
  createOrderSchema,
  customerSchema,
  type CreateOrderInput,
} from "@/lib/schemas/checkout";
import { ClientUploadError, uploadFileToS3 } from "@/lib/upload-client";
import type { PaymentMethod } from "@/models/Order";
import { OrderSummary, type PhotoUploadState } from "./OrderSummary";
import { ReceiptUploader } from "./ReceiptUploader";

export interface CheckoutClientProps {
  zones: ShippingZoneDTO[];
  settings: PublicSettingsDTO | null;
}

type FieldErrors = Partial<
  Record<"name" | "phone" | "email" | "governorate" | "address" | "receipt", string>
>;

export function CheckoutClient({ zones, settings }: CheckoutClientProps) {
  const t = useTranslations("Checkout");
  const locale = useLocale();
  const router = useRouter();
  const { toast } = useToast();
  const { items, subtotal, clearCart } = useCart();

  const idempotencyKeyRef = useRef<string>(crypto.randomUUID());
  const submittingRef = useRef(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [governorate, setGovernorate] = useState(zones[0]?.governorate.en ?? "");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [website, setWebsite] = useState(""); // honeypot

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("instapay");
  const [receiptKey, setReceiptKey] = useState<string | undefined>();

  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    discount: number;
  }>();

  const [uploadedPhotoKeys, setUploadedPhotoKeys] = useState<Record<string, string>>({});
  const [photoStatus, setPhotoStatus] = useState<Record<string, PhotoUploadState>>({});

  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [redirecting, setRedirecting] = useState(false);

  const selectedZone = useMemo(
    () => zones.find((zone) => zone.governorate.en === governorate),
    [zones, governorate],
  );

  const totals = useMemo(
    () =>
      calculateOrderTotals({
        subtotal,
        shippingZoneFee: selectedZone?.fee ?? 0,
        freeShippingThreshold: settings?.freeShippingThreshold,
        discount: appliedCoupon?.discount ?? 0,
      }),
    [subtotal, selectedZone, settings, appliedCoupon],
  );

  const lostPhotoItems = useMemo(() => items.filter(isPhotoLost), [items]);
  const hasLostPhotos = lostPhotoItems.length > 0;

  if (redirecting) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <p className="font-heading text-xl text-gold-light">{t("submitting")}</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <Card>
          <CardHeader>
            <CardTitle>{t("emptyTitle")}</CardTitle>
          </CardHeader>
          <CardBody className="space-y-6 pb-8">
            <p className="text-cream/75">{t("emptyText")}</p>
            <Link href="/shop" className={buttonStyles("primary", "lg")}>
              {t("emptyCta")}
            </Link>
          </CardBody>
        </Card>
      </div>
    );
  }

  function mapValidationMessage(code: string | undefined): string {
    switch (code) {
      case "NAME_REQUIRED":
        return t("validation.NAME_REQUIRED");
      case "INVALID_PHONE":
        return t("validation.INVALID_PHONE");
      case "INVALID_EMAIL":
        return t("validation.INVALID_EMAIL");
      case "ADDRESS_REQUIRED":
        return t("validation.ADDRESS_REQUIRED");
      case "GOVERNORATE_REQUIRED":
        return t("validation.GOVERNORATE_REQUIRED");
      default:
        return t("errors.GENERIC");
    }
  }

  function mapServerError(code: string | undefined): string {
    switch (code) {
      case "COUPON_NOT_FOUND":
      case "COUPON_INACTIVE":
      case "COUPON_EXPIRED":
      case "COUPON_USAGE_LIMIT":
      case "COUPON_MIN_SUBTOTAL":
      case "INSUFFICIENT_STOCK":
      case "INSUFFICIENT_VARIANT_STOCK":
      case "PRODUCT_UNAVAILABLE":
      case "INVALID_SHIPPING_ZONE":
      case "RECEIPT_INVALID":
      case "CUSTOM_PHOTO_INVALID":
      case "RATE_LIMITED":
        return t(`errors.${code}`);
      default:
        return t("errors.GENERIC");
    }
  }

  async function handleApplyCoupon(code: string): Promise<string | undefined> {
    try {
      const response = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, subtotal }),
      });
      const json = (await response.json()) as {
        data?: { code: string; discount: number };
        error?: { code?: string };
      };
      if (!response.ok || !json.data) {
        if (response.status === 429) return t("errors.RATE_LIMITED");
        return mapServerError(json.error?.code);
      }
      setAppliedCoupon({
        code: json.data.code,
        discount: json.data.discount,
      });
      return undefined;
    } catch {
      return t("errors.GENERIC");
    }
  }

  async function copyTransferHandle(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast(t("copied"), "success");
    } catch {
      // Ignore clipboard permission errors cleanly.
    }
  }

  async function uploadSingleCustomPhoto(itemId: string): Promise<string> {
    const existingKey = uploadedPhotoKeys[itemId];
    if (existingKey) return existingKey;

    const cartItem = items.find((entry) => entry.id === itemId);
    if (!cartItem || cartItem.customization?.type !== "photo") {
      throw new Error("MISSING_ITEM");
    }

    const file = getPhotoFile(cartItem.customization.photoId);
    if (!file) {
      throw new Error("LOST_PHOTO");
    }

    setPhotoStatus((prev) => ({
      ...prev,
      [itemId]: { status: "uploading", progress: 0 },
    }));

    try {
      const key = await uploadFileToS3({
        file,
        purpose: "custom-photo",
        onProgress: (progress) =>
          setPhotoStatus((prev) => ({
            ...prev,
            [itemId]: { status: "uploading", progress },
          })),
      });

      setUploadedPhotoKeys((prev) => ({ ...prev, [itemId]: key }));
      setPhotoStatus((prev) => ({
        ...prev,
        [itemId]: { status: "done", progress: 100 },
      }));
      return key;
    } catch (caught) {
      const code = caught instanceof ClientUploadError ? caught.code : "UPLOAD_FAILED";
      const message = t(`uploadErrors.${code}`);
      setPhotoStatus((prev) => ({
        ...prev,
        [itemId]: { status: "error", progress: 0, error: message },
      }));
      throw caught;
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    setSubmitError(undefined);
    const errors: FieldErrors = {};

    const parsedCustomer = customerSchema.safeParse({
      name,
      phone,
      email,
      governorate,
      address,
    });

    if (!parsedCustomer.success) {
      const fieldIssues = parsedCustomer.error.issues;
      for (const issue of fieldIssues) {
        const key = issue.path[0] as keyof FieldErrors | undefined;
        if (key && !errors[key]) {
          errors[key] = mapValidationMessage(issue.message);
        }
      }
    }

    if (!receiptKey) {
      errors.receipt = t("validation.RECEIPT_REQUIRED");
    }

    if (hasLostPhotos) {
      setSubmitError(t("validation.LOST_PHOTO"));
      setFieldErrors(errors);
      return;
    }

    if (Object.keys(errors).length > 0 || !parsedCustomer.success || !receiptKey) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    submittingRef.current = true;
    setSubmitting(true);

    try {
      // Upload any pending custom bracelet photos to S3 first.
      const resolvedPhotoKeys: Record<string, string> = { ...uploadedPhotoKeys };
      for (const item of items) {
        if (item.customization?.type === "photo" && !resolvedPhotoKeys[item.id]) {
          resolvedPhotoKeys[item.id] = await uploadSingleCustomPhoto(item.id);
        }
      }

      const orderPayload: CreateOrderInput = {
        idempotencyKey: idempotencyKeyRef.current,
        customer: parsedCustomer.data,
        paymentMethod,
        receiptKey,
        couponCode: appliedCoupon?.code,
        notes: notes.trim() || undefined,
        ...(website ? { website } : {}),
        items: items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          ...(item.size || item.material || item.color
            ? {
                variant: {
                  ...(item.size ? { size: item.size } : {}),
                  ...(item.material ? { material: item.material } : {}),
                  ...(item.color ? { color: item.color } : {}),
                },
              }
            : {}),
          ...(item.customization
            ? item.customization.type === "text"
              ? {
                  customization: {
                    type: "text" as const,
                    text: item.customization.text,
                  },
                }
              : {
                  customization: {
                    type: "photo" as const,
                    photoKey: resolvedPhotoKeys[item.id],
                  },
                }
            : {}),
        })),
      };

      const validatedOrder = createOrderSchema.safeParse(orderPayload);
      if (!validatedOrder.success) {
        setSubmitError(t("errors.GENERIC"));
        return;
      }

      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validatedOrder.data),
      });

      const json = (await response.json()) as {
        data?: { orderNumber: string; token: string };
        error?: { code?: string };
      };

      if (!response.ok || !json.data) {
        setSubmitError(
          response.status === 429
            ? t("errors.RATE_LIMITED")
            : mapServerError(json.error?.code),
        );
        return;
      }

      setRedirecting(true);
      clearCart();
      router.push(
        `/order/${json.data.orderNumber}?token=${encodeURIComponent(json.data.token)}`,
      );
    } catch (caught) {
      if (caught instanceof ClientUploadError) {
        setSubmitError(t(`uploadErrors.${caught.code}`));
      } else if (caught instanceof Error && caught.message === "LOST_PHOTO") {
        setSubmitError(t("validation.LOST_PHOTO"));
      } else {
        setSubmitError(t("errors.GENERIC"));
      }
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  }

  const transferValue =
    paymentMethod === "instapay"
      ? settings?.instapayHandle
      : settings?.vodafoneCashNumber;

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <header className="mb-10 max-w-2xl">
        <p className="mb-3 type-eyebrow text-gold">{t("eyebrow")}</p>
        <h1 className="mb-3 text-section font-bold">{t("title")}</h1>
        <p className="text-body text-cream/80">{t("subtitle")}</p>
      </header>

      {hasLostPhotos && (
        <div
          role="alert"
          className="mb-8 border border-amber-400/50 bg-amber-400/10 px-5 py-4 text-sm text-amber-200"
        >
          <p className="font-heading text-base text-amber-100">{t("lostPhotoTitle")}</p>
          <p className="mt-1">{t("lostPhotoText")}</p>
        </div>
      )}

      <div className="grid gap-10 lg:grid-cols-[1.2fr_0.9fr]">
        <form onSubmit={handleSubmit} noValidate className="space-y-8">
          {/* Honeypot field */}
          <div className="sr-only" aria-hidden="true">
            <label htmlFor="checkout-website">Website</label>
            <input
              id="checkout-website"
              name="website"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
            />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>{t("customerSection")}</CardTitle>
            </CardHeader>
            <CardBody className="space-y-5 pb-6">
              <Input
                label={t("nameLabel")}
                placeholder={t("namePlaceholder")}
                autoComplete="name"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setFieldErrors((prev) => ({ ...prev, name: undefined }));
                }}
                error={fieldErrors.name}
                required
              />

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <Input
                    type="tel"
                    inputMode="numeric"
                    dir="ltr"
                    className="text-start"
                    label={t("phoneLabel")}
                    placeholder={t("phonePlaceholder")}
                    autoComplete="tel"
                    value={phone}
                    onChange={(event) => {
                      setPhone(event.target.value);
                      setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                    }}
                    error={fieldErrors.phone}
                    required
                  />
                  <p className="mt-1.5 text-small text-muted">{t("phoneHint")}</p>
                </div>

                <Input
                  type="email"
                  inputMode="email"
                  dir="ltr"
                  className="text-start"
                  label={t("emailLabel")}
                  placeholder={t("emailPlaceholder")}
                  autoComplete="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }}
                  error={fieldErrors.email}
                />
              </div>

              <Select
                label={t("governorateLabel")}
                placeholder={t("governoratePlaceholder")}
                autoComplete="address-level1"
                value={governorate}
                onChange={(event) => {
                  setGovernorate(event.target.value);
                  setFieldErrors((prev) => ({ ...prev, governorate: undefined }));
                }}
                error={fieldErrors.governorate}
                options={zones.map((zone) => ({
                  value: zone.governorate.en,
                  label: `${localize(zone.governorate, locale)} — ${formatPrice(zone.fee, locale)}`,
                }))}
              />

              <Textarea
                label={t("addressLabel")}
                placeholder={t("addressPlaceholder")}
                autoComplete="street-address"
                rows={3}
                value={address}
                onChange={(event) => {
                  setAddress(event.target.value);
                  setFieldErrors((prev) => ({ ...prev, address: undefined }));
                }}
                error={fieldErrors.address}
                required
              />

              <Textarea
                label={t("notesLabel")}
                placeholder={t("notesPlaceholder")}
                rows={2}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>{t("paymentSection")}</CardTitle>
            </CardHeader>
            <CardBody className="space-y-6 pb-6">
              <fieldset className="space-y-3">
                <legend className="type-label text-gold-light">
                  {t("paymentMethodLabel")}
                </legend>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(
                    [
                      { key: "instapay", label: t("instapay") },
                      { key: "vodafone_cash", label: t("vodafoneCash") },
                    ] as const
                  ).map((method) => {
                    const selected = paymentMethod === method.key;
                    return (
                      <label
                        key={method.key}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 border px-4 py-3 transition-colors duration-300",
                          selected
                            ? "border-gold bg-gold/15 text-gold-light"
                            : "border-gold/25 bg-ink/40 text-cream/80 hover:border-gold/60",
                        )}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          value={method.key}
                          checked={selected}
                          onChange={() => setPaymentMethod(method.key)}
                          className="accent-gold"
                        />
                        <span className="font-heading text-sm">{method.label}</span>
                      </label>
                    );
                  })}
                </div>
              </fieldset>

              {transferValue && (
                <div className="space-y-3 border border-gold/30 bg-ink/70 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-small text-muted">
                        {paymentMethod === "instapay"
                          ? t("instapayLabel")
                          : t("vodafoneLabel")}
                      </p>
                      <p dir="ltr" className="font-heading text-lg text-gold-light">
                        {transferValue}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => void copyTransferHandle(transferValue)}
                    >
                      {t("copy")}
                    </Button>
                  </div>
                  <div className="gold-line opacity-40" />
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className="text-cream/80">{t("transferExact")}</span>
                    <span className="font-heading text-lg text-gold">
                      {formatPrice(totals.total, locale)}
                    </span>
                  </div>
                </div>
              )}

              <ReceiptUploader
                receiptKey={receiptKey}
                onChange={(nextKey) => {
                  setReceiptKey(nextKey);
                  if (nextKey) {
                    setFieldErrors((prev) => ({ ...prev, receipt: undefined }));
                  }
                }}
                error={fieldErrors.receipt}
              />
            </CardBody>
          </Card>

          {submitError && (
            <div
              role="alert"
              className="border border-red-400/50 bg-red-400/10 px-4 py-3 text-sm text-red-200"
            >
              {submitError}
            </div>
          )}

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={submitting || hasLostPhotos}
          >
            {submitting ? t("submitting") : t("submit")}
          </Button>
        </form>

        <div>
          <OrderSummary
            items={items}
            photoStatus={photoStatus}
            onRetryPhoto={(itemId) => void uploadSingleCustomPhoto(itemId)}
            subtotal={totals.subtotal}
            shippingFee={totals.shippingFee}
            freeShippingThreshold={settings?.freeShippingThreshold}
            discount={totals.discount}
            total={totals.total}
            appliedCoupon={appliedCoupon}
            onApplyCoupon={handleApplyCoupon}
            onRemoveCoupon={() => setAppliedCoupon(undefined)}
          />
        </div>
      </div>
    </div>
  );
}
