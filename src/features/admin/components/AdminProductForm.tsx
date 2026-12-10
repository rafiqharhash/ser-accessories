"use client";

import { useId, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import {
  Badge,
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
import type { AdminProductDTO } from "@/server/modules/catalog/admin-service";
import { adminProductInputSchema, slugify } from "@/shared/schemas/admin-catalog";
import { toPublicMediaUrl } from "@/shared/schemas/upload";
import { ClientUploadError, uploadFileToS3 } from "@/client/upload-client";
import {
  PRODUCT_CATEGORIES,
  type ProductCategory,
  type ProductVariantType,
} from "@/shared/types/product";

interface ImageDraft {
  url: string;
  key?: string;
  altEn: string;
  altAr: string;
}

interface VariantValueDraft {
  key: string;
  labelEn: string;
  labelAr: string;
  priceDelta: string;
  stock: string;
}

interface VariantGroupDraft {
  type: ProductVariantType;
  values: VariantValueDraft[];
}

export interface AdminProductFormProps {
  initialProduct?: AdminProductDTO;
}

export function AdminProductForm({ initialProduct }: AdminProductFormProps) {
  const isEdit = Boolean(initialProduct);
  const t = useTranslations("Admin.products");
  const tf = useTranslations("Admin.products.form");
  const tCat = useTranslations("Categories");
  const tUpload = useTranslations("Checkout.uploadErrors");
  const router = useRouter();
  const { toast } = useToast();
  const uploadInputId = useId();

  const [version, setVersion] = useState(initialProduct?.version ?? 1);
  const [conflictBanner, setConflictBanner] = useState(false);
  const [saving, setSaving] = useState(false);

  const [nameEn, setNameEn] = useState(initialProduct?.name.en ?? "");
  const [nameAr, setNameAr] = useState(initialProduct?.name.ar ?? "");
  const [slug, setSlug] = useState(initialProduct?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [category, setCategory] = useState<ProductCategory>(
    initialProduct?.category ?? "bag",
  );
  const [descEn, setDescEn] = useState(initialProduct?.description.en ?? "");
  const [descAr, setDescAr] = useState(initialProduct?.description.ar ?? "");

  const [price, setPrice] = useState(initialProduct ? String(initialProduct.price) : "");
  const [compareAtPrice, setCompareAtPrice] = useState(
    initialProduct?.compareAtPrice !== undefined
      ? String(initialProduct.compareAtPrice)
      : "",
  );
  const [sortOrder, setSortOrder] = useState(
    initialProduct ? String(initialProduct.sortOrder) : "0",
  );
  const [active, setActive] = useState(initialProduct?.active ?? true);
  const [featured, setFeatured] = useState(initialProduct?.featured ?? false);

  const [images, setImages] = useState<ImageDraft[]>(() =>
    (initialProduct?.imageMeta ?? []).map((img) => ({
      url: img.url,
      key: img.key,
      altEn: img.alt.en,
      altAr: img.alt.ar,
    })),
  );
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const [variants, setVariants] = useState<VariantGroupDraft[]>(() =>
    (initialProduct?.variants ?? []).map((g) => ({
      type: g.type,
      values: g.values.map((v) => ({
        key: v.key,
        labelEn: v.label.en,
        labelAr: v.label.ar,
        priceDelta: v.priceDelta !== undefined ? String(v.priceDelta) : "",
        stock: v.stock !== undefined ? String(v.stock) : "",
      })),
    })),
  );
  const [stock, setStock] = useState(initialProduct ? String(initialProduct.stock) : "0");

  const [isCustomizable, setIsCustomizable] = useState(
    initialProduct?.isCustomizable ?? false,
  );
  const [allowText, setAllowText] = useState(
    initialProduct?.customization.allowText ?? false,
  );
  const [allowPhoto, setAllowPhoto] = useState(
    initialProduct?.customization.allowPhoto ?? false,
  );
  const [maxChars, setMaxChars] = useState(
    initialProduct ? String(initialProduct.customization.maxChars) : "12",
  );

  const [errorBanner, setErrorBanner] = useState<string>();

  const hasVariantStock = variants.some((g) =>
    g.values.some((v) => v.stock.trim() !== ""),
  );

  const computedVariantStock = (() => {
    const stockGroup = variants.find((g) => g.values.some((v) => v.stock.trim() !== ""));
    if (!stockGroup) return Number(stock) || 0;
    return stockGroup.values.reduce(
      (sum, v) => sum + (v.stock.trim() !== "" ? Math.max(0, Number(v.stock) || 0) : 0),
      0,
    );
  })();

  async function handleImageUpload(files: FileList | null) {
    if (!files || files.length === 0) return;

    for (const file of Array.from(files)) {
      try {
        setUploadProgress(0);
        const key = await uploadFileToS3({
          file,
          purpose: "product-image",
          onProgress: setUploadProgress,
        });
        setImages((prev) => [
          ...prev,
          { url: toPublicMediaUrl(key), key, altEn: "", altAr: "" },
        ]);
      } catch (caught) {
        const code = caught instanceof ClientUploadError ? caught.code : "UPLOAD_FAILED";
        toast(tUpload(code), "error");
      } finally {
        setUploadProgress(null);
      }
    }
  }

  function moveImage(from: number, to: number) {
    if (to < 0 || to >= images.length || from === to) return;
    setImages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  function addVariantGroup() {
    const used = new Set(variants.map((g) => g.type));
    const nextType = (["size", "material", "color"] as const).find(
      (candidate) => !used.has(candidate),
    );
    if (!nextType) return;

    setVariants((prev) => [
      ...prev,
      {
        type: nextType,
        values: [{ key: "", labelEn: "", labelAr: "", priceDelta: "", stock: "" }],
      },
    ]);
  }

  async function reloadProduct() {
    if (!initialProduct) return;
    const res = await fetch(`/api/admin/products/${initialProduct.id}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const json = (await res.json()) as { data?: { product: AdminProductDTO } };
    const p = json.data?.product;
    if (!p) return;

    setVersion(p.version);
    setNameEn(p.name.en);
    setNameAr(p.name.ar);
    setSlug(p.slug);
    setCategory(p.category);
    setDescEn(p.description.en);
    setDescAr(p.description.ar);
    setPrice(String(p.price));
    setCompareAtPrice(p.compareAtPrice !== undefined ? String(p.compareAtPrice) : "");
    setSortOrder(String(p.sortOrder));
    setActive(p.active);
    setFeatured(p.featured);
    setImages(
      p.imageMeta.map((img) => ({
        url: img.url,
        key: img.key,
        altEn: img.alt.en,
        altAr: img.alt.ar,
      })),
    );
    setVariants(
      p.variants.map((g) => ({
        type: g.type,
        values: g.values.map((v) => ({
          key: v.key,
          labelEn: v.label.en,
          labelAr: v.label.ar,
          priceDelta: v.priceDelta !== undefined ? String(v.priceDelta) : "",
          stock: v.stock !== undefined ? String(v.stock) : "",
        })),
      })),
    );
    setStock(String(p.stock));
    setIsCustomizable(p.isCustomizable);
    setAllowText(p.customization.allowText);
    setAllowPhoto(p.customization.allowPhoto);
    setMaxChars(String(p.customization.maxChars));
    setConflictBanner(false);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorBanner(undefined);

    const payload = {
      slug: slug.trim().toLowerCase(),
      category,
      name: { ar: nameAr.trim(), en: nameEn.trim() },
      description: { ar: descAr.trim(), en: descEn.trim() },
      price: Number(price),
      compareAtPrice: compareAtPrice.trim() ? Number(compareAtPrice) : null,
      images: images.map((img) => ({
        url: img.url,
        ...(img.key ? { key: img.key } : {}),
        alt: { ar: img.altAr.trim(), en: img.altEn.trim() },
      })),
      variants: variants.map((g) => ({
        type: g.type,
        values: g.values.map((v) => ({
          key: v.key.trim(),
          label: { ar: v.labelAr.trim(), en: v.labelEn.trim() },
          priceDelta: v.priceDelta.trim() ? Number(v.priceDelta) : null,
          stock: v.stock.trim() ? Number(v.stock) : null,
        })),
      })),
      stock: hasVariantStock ? computedVariantStock : Number(stock),
      isCustomizable,
      customization: {
        allowText: isCustomizable ? allowText : false,
        allowPhoto: isCustomizable ? allowPhoto : false,
        maxChars: isCustomizable && allowText ? Number(maxChars) || 0 : 0,
      },
      active,
      featured,
      sortOrder: Number(sortOrder) || 0,
    };

    const parsed = adminProductInputSchema.safeParse(payload);
    if (!parsed.success) {
      const firstMsg = parsed.error.issues[0]?.message;
      if (firstMsg === "IMAGE_REQUIRED" || firstMsg === "CUSTOMIZATION_OPTION_REQUIRED") {
        setErrorBanner(tf(`errors.${firstMsg}`));
      } else {
        setErrorBanner(tf("errors.GENERIC"));
      }
      return;
    }

    setSaving(true);
    try {
      const endpoint = isEdit
        ? `/api/admin/products/${initialProduct!.id}`
        : "/api/admin/products";
      const method = isEdit ? "PATCH" : "POST";
      const body = isEdit ? { ...parsed.data, version } : parsed.data;

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const json = (await res.json()) as {
        data?: { product: AdminProductDTO };
        error?: { code?: string };
      };

      if (!res.ok || !json.data?.product) {
        const code = json.error?.code;
        if (res.status === 409 && code === "VERSION_CONFLICT") {
          setConflictBanner(true);
          setErrorBanner(tf("errors.VERSION_CONFLICT"));
        } else if (code === "SLUG_EXISTS") {
          setErrorBanner(tf("errors.SLUG_EXISTS"));
        } else {
          setErrorBanner(tf("errors.GENERIC"));
        }
        return;
      }

      toast(isEdit ? tf("updatedToast") : tf("createdToast"), "success");
      if (!isEdit) {
        router.replace(`/admin/products/${json.data.product.id}`);
      } else {
        setVersion(json.data.product.version);
        setConflictBanner(false);
      }
      router.refresh();
    } catch {
      setErrorBanner(tf("errors.GENERIC"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-2">
        <Link
          href="/admin/products"
          className="text-small text-gold-deep transition-colors hover:text-gold-deep"
        >
          ← {t("backToProducts")}
        </Link>
        <h1 className="text-section font-bold">
          {isEdit ? t("editProduct") : t("newProduct")}
        </h1>
      </header>

      {conflictBanner && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 border border-red-400/50 bg-red-400/10 px-5 py-4 text-sm text-red-800"
        >
          <p>{tf("conflictBanner")}</p>
          <Button variant="outline" size="sm" onClick={() => void reloadProduct()}>
            {tf("reload")}
          </Button>
        </div>
      )}

      {errorBanner && (
        <div
          role="alert"
          className="rounded-lg border border-red-400/50 bg-red-400/10 px-4 py-3 text-sm text-red-800"
        >
          {errorBanner}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        <Card>
          <CardHeader>
            <CardTitle>{tf("basicCard")}</CardTitle>
          </CardHeader>
          <CardBody className="space-y-4 pb-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={tf("nameEn")}
                value={nameEn}
                onChange={(event) => {
                  const next = event.target.value;
                  setNameEn(next);
                  if (!isEdit && !slugTouched) {
                    setSlug(slugify(next));
                  }
                }}
                required
              />
              <Input
                label={tf("nameAr")}
                value={nameAr}
                onChange={(event) => setNameAr(event.target.value)}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Input
                  dir="ltr"
                  className="text-start"
                  label={tf("slugLabel")}
                  value={slug}
                  onChange={(event) => {
                    setSlugTouched(true);
                    setSlug(event.target.value);
                  }}
                  required
                />
                <p className="mt-1 text-small text-umber">{tf("slugHint")}</p>
              </div>
              <Select
                label={tf("category")}
                value={category}
                onChange={(event) => setCategory(event.target.value as ProductCategory)}
                options={[
                  ...PRODUCT_CATEGORIES.map((value) => ({ value, label: tCat(value) })),
                ]}
              />
            </div>

            <Textarea
              label={tf("descEn")}
              dir="ltr"
              rows={3}
              value={descEn}
              onChange={(event) => setDescEn(event.target.value)}
              required
            />
            <Textarea
              label={tf("descAr")}
              dir="rtl"
              lang="ar"
              rows={3}
              value={descAr}
              onChange={(event) => setDescAr(event.target.value)}
              required
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{tf("pricingCard")}</CardTitle>
          </CardHeader>
          <CardBody className="space-y-4 pb-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                type="number"
                dir="ltr"
                min={0}
                label={tf("price")}
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                required
              />
              <Input
                type="number"
                dir="ltr"
                min={0}
                label={tf("compareAtPrice")}
                value={compareAtPrice}
                onChange={(event) => setCompareAtPrice(event.target.value)}
              />
              <Input
                type="number"
                dir="ltr"
                min={0}
                label={tf("sortOrder")}
                value={sortOrder}
                onChange={(event) => setSortOrder(event.target.value)}
              />
            </div>

            <div className="flex flex-wrap gap-6 pt-2">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-espresso">
                <input
                  type="checkbox"
                  checked={active}
                  onChange={(event) => setActive(event.target.checked)}
                  className="size-4 accent-espresso"
                />
                {tf("active")}
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-espresso">
                <input
                  type="checkbox"
                  checked={featured}
                  onChange={(event) => setFeatured(event.target.checked)}
                  className="size-4 accent-espresso"
                />
                {tf("featured")}
              </label>
            </div>
          </CardBody>
        </Card>

        {/* Images */}
        <Card>
          <CardHeader>
            <CardTitle>{tf("imagesCard")}</CardTitle>
            <p className="mt-1 text-small text-umber">{tf("imagesHint")}</p>
          </CardHeader>
          <CardBody className="space-y-4 pb-6">
            <div className="flex flex-wrap items-center gap-3">
              <input
                id={uploadInputId}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="peer sr-only"
                onChange={(event) => {
                  void handleImageUpload(event.target.files);
                  event.target.value = "";
                }}
              />
              <label
                htmlFor={uploadInputId}
                className={buttonStyles(
                  "outline",
                  "sm",
                  "cursor-pointer peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-gold",
                )}
              >
                {tf("uploadImages")}
              </label>
              {uploadProgress !== null && (
                <span className="text-small text-gold-deep">
                  {tf("uploading", { percent: uploadProgress })}
                </span>
              )}
            </div>

            {images.length > 0 && (
              <ul className="space-y-3">
                {images.map((img, idx) => (
                  <li
                    key={`${img.url}-${idx}`}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null) moveImage(dragIndex, idx);
                      setDragIndex(null);
                    }}
                    className="flex flex-col gap-3 border border-espresso/12 bg-canvas/50 p-3 sm:flex-row sm:items-center"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.url}
                      alt={img.altEn || nameEn}
                      width={80}
                      height={80}
                      loading="lazy"
                      decoding="async"
                      className="size-20 shrink-0 border border-espresso/12 object-cover"
                    />
                    <div className="grid flex-1 gap-2 sm:grid-cols-2">
                      <Input
                        label={tf("altEn")}
                        value={img.altEn}
                        onChange={(e) =>
                          setImages((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, altEn: e.target.value } : item,
                            ),
                          )
                        }
                      />
                      <Input
                        label={tf("altAr")}
                        value={img.altAr}
                        onChange={(e) =>
                          setImages((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, altAr: e.target.value } : item,
                            ),
                          )
                        }
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {idx === 0 && <Badge variant="gold">{tf("coverBadge")}</Badge>}
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={idx === 0}
                        onClick={() => moveImage(idx, idx - 1)}
                      >
                        {tf("moveUp")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={idx === images.length - 1}
                        onClick={() => moveImage(idx, idx + 1)}
                      >
                        {tf("moveDown")}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          setImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="text-red-700 hover:text-red-800"
                      >
                        {tf("removeImage")}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        {/* Variants & Stock */}
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>{tf("variantsCard")}</CardTitle>
            {variants.length < 3 && (
              <Button variant="outline" size="sm" onClick={addVariantGroup}>
                {tf("addVariantGroup")}
              </Button>
            )}
          </CardHeader>
          <CardBody className="space-y-5 pb-6">
            <div className="max-w-xs">
              <Input
                type="number"
                dir="ltr"
                min={0}
                disabled={hasVariantStock}
                label={tf("productStock")}
                value={hasVariantStock ? String(computedVariantStock) : stock}
                onChange={(event) => setStock(event.target.value)}
              />
            </div>
            {hasVariantStock && (
              <p className="text-small text-gold-deep">{tf("variantStockNote")}</p>
            )}

            {variants.map((group, gIdx) => (
              <div
                key={gIdx}
                className="space-y-3 border border-espresso/12 bg-canvas/50 p-4"
              >
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="w-48">
                    <Select
                      label={tf("variantType")}
                      value={group.type}
                      onChange={(e) =>
                        setVariants((prev) =>
                          prev.map((item, i) =>
                            i === gIdx
                              ? { ...item, type: e.target.value as ProductVariantType }
                              : item,
                          ),
                        )
                      }
                      options={(["size", "material", "color"] as const).map((vt) => ({
                        value: vt,
                        label: tf(`variantTypes.${vt}`),
                      }))}
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setVariants((prev) =>
                          prev.map((item, i) =>
                            i === gIdx
                              ? {
                                  ...item,
                                  values: [
                                    ...item.values,
                                    {
                                      key: "",
                                      labelEn: "",
                                      labelAr: "",
                                      priceDelta: "",
                                      stock: "",
                                    },
                                  ],
                                }
                              : item,
                          ),
                        )
                      }
                    >
                      {tf("addValue")}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-700"
                      onClick={() =>
                        setVariants((prev) => prev.filter((_, i) => i !== gIdx))
                      }
                    >
                      {tf("removeGroup")}
                    </Button>
                  </div>
                </div>

                <div className="space-y-3">
                  {group.values.map((val, vIdx) => (
                    <div
                      key={vIdx}
                      className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_6rem_6rem_auto] sm:items-end"
                    >
                      <Input
                        dir="ltr"
                        label={tf("valueKey")}
                        value={val.key}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((item, i) =>
                              i === gIdx
                                ? {
                                    ...item,
                                    values: item.values.map((vv, j) =>
                                      j === vIdx ? { ...vv, key: e.target.value } : vv,
                                    ),
                                  }
                                : item,
                            ),
                          )
                        }
                        required
                      />
                      <Input
                        label={tf("valueLabelEn")}
                        value={val.labelEn}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((item, i) =>
                              i === gIdx
                                ? {
                                    ...item,
                                    values: item.values.map((vv, j) =>
                                      j === vIdx
                                        ? { ...vv, labelEn: e.target.value }
                                        : vv,
                                    ),
                                  }
                                : item,
                            ),
                          )
                        }
                        required
                      />
                      <Input
                        label={tf("valueLabelAr")}
                        value={val.labelAr}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((item, i) =>
                              i === gIdx
                                ? {
                                    ...item,
                                    values: item.values.map((vv, j) =>
                                      j === vIdx
                                        ? { ...vv, labelAr: e.target.value }
                                        : vv,
                                    ),
                                  }
                                : item,
                            ),
                          )
                        }
                        required
                      />
                      <Input
                        type="number"
                        dir="ltr"
                        label={tf("valuePriceDelta")}
                        value={val.priceDelta}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((item, i) =>
                              i === gIdx
                                ? {
                                    ...item,
                                    values: item.values.map((vv, j) =>
                                      j === vIdx
                                        ? { ...vv, priceDelta: e.target.value }
                                        : vv,
                                    ),
                                  }
                                : item,
                            ),
                          )
                        }
                      />
                      <Input
                        type="number"
                        dir="ltr"
                        min={0}
                        label={tf("valueStock")}
                        value={val.stock}
                        onChange={(e) =>
                          setVariants((prev) =>
                            prev.map((item, i) =>
                              i === gIdx
                                ? {
                                    ...item,
                                    values: item.values.map((vv, j) =>
                                      j === vIdx ? { ...vv, stock: e.target.value } : vv,
                                    ),
                                  }
                                : item,
                            ),
                          )
                        }
                      />
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={group.values.length <= 1}
                        onClick={() =>
                          setVariants((prev) =>
                            prev.map((item, i) =>
                              i === gIdx
                                ? {
                                    ...item,
                                    values: item.values.filter((_, j) => j !== vIdx),
                                  }
                                : item,
                            ),
                          )
                        }
                      >
                        {tf("removeValue")}
                      </Button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </CardBody>
        </Card>

        {/* Customization */}
        <Card>
          <CardHeader>
            <CardTitle>{tf("customCard")}</CardTitle>
          </CardHeader>
          <CardBody className="space-y-4 pb-6">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-espresso">
              <input
                type="checkbox"
                checked={isCustomizable}
                onChange={(e) => setIsCustomizable(e.target.checked)}
                className="size-4 accent-espresso"
              />
              {tf("isCustomizable")}
            </label>

            {isCustomizable && (
              <div className="grid gap-4 border border-espresso/12 bg-canvas/50 p-4 sm:grid-cols-3 sm:items-end">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-espresso">
                  <input
                    type="checkbox"
                    checked={allowText}
                    onChange={(e) => setAllowText(e.target.checked)}
                    className="size-4 accent-espresso"
                  />
                  {tf("allowText")}
                </label>
                <label className="flex cursor-pointer items-center gap-2 text-sm text-espresso">
                  <input
                    type="checkbox"
                    checked={allowPhoto}
                    onChange={(e) => setAllowPhoto(e.target.checked)}
                    className="size-4 accent-espresso"
                  />
                  {tf("allowPhoto")}
                </label>
                {allowText && (
                  <Input
                    type="number"
                    dir="ltr"
                    min={1}
                    max={60}
                    label={tf("maxChars")}
                    value={maxChars}
                    onChange={(e) => setMaxChars(e.target.value)}
                  />
                )}
              </div>
            )}
          </CardBody>
        </Card>

        <Button type="submit" size="lg" disabled={saving}>
          {saving ? tf("saving") : isEdit ? tf("saveUpdate") : tf("saveCreate")}
        </Button>
      </form>
    </div>
  );
}
