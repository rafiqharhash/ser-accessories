import { AppError } from "@/server/errors";
import { revalidateTag } from "next/cache";
import type { AuthenticatedAdmin } from "@/server/auth/admin/guard";
import { CACHE_TAGS } from "@/server/cache-tags";
import { connectDB } from "@/server/db/connection";
import { verifyS3Object } from "@/server/storage/s3";
import type {
  AdminProductInput,
  AdminProductsQuery,
  UpdateProductInput,
} from "@/shared/schemas/admin-catalog";
import { toPublicMediaUrl } from "@/shared/schemas/upload";
import { OrderModel } from "@/server/db/models/Order";
import {
  ProductModel,
  type ProductDoc,
  type ProductImageMetaDoc,
  type ProductVariantGroupDoc,
} from "@/server/db/models/Product";
import type { LocalizedText, ProductCategory } from "@/shared/types/product";

export interface AdminProductDTO {
  id: string;
  slug: string;
  category: ProductCategory;
  name: LocalizedText;
  description: LocalizedText;
  price: number;
  compareAtPrice?: number;
  images: string[];
  imageMeta: Array<{
    url: string;
    key?: string;
    alt: LocalizedText;
  }>;
  variants: Array<{
    type: "size" | "material" | "color";
    values: Array<{
      key: string;
      label: LocalizedText;
      priceDelta?: number;
      stock?: number;
    }>;
  }>;
  hasVariantStock: boolean;
  stock: number;
  isCustomizable: boolean;
  customization: {
    allowText: boolean;
    allowPhoto: boolean;
    maxChars: number;
  };
  active: boolean;
  featured: boolean;
  sortOrder: number;
  version: number;
  hasOrders: boolean;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function serializeAdminProduct(
  doc: ProductDoc,
  orderedIds: Set<string>,
): AdminProductDTO {
  const imageMeta: AdminProductDTO["imageMeta"] =
    doc.imageMeta && doc.imageMeta.length > 0
      ? doc.imageMeta.map((img) => ({
          url: toPublicMediaUrl(img.key || img.url),
          ...(img.key ? { key: img.key } : {}),
          alt: { ar: img.alt?.ar ?? "", en: img.alt?.en ?? "" },
        }))
      : (doc.images ?? []).map((url) => ({
          url: toPublicMediaUrl(url),
          alt: { ar: "", en: "" },
        }));

  const hasVariantStock = (doc.variants ?? []).some((g) =>
    g.values.some((v) => v.stock !== undefined),
  );

  return {
    id: doc._id.toString(),
    slug: doc.slug,
    category: doc.category,
    name: { ar: doc.name.ar, en: doc.name.en },
    description: { ar: doc.description.ar, en: doc.description.en },
    price: doc.price,
    ...(doc.compareAtPrice !== undefined ? { compareAtPrice: doc.compareAtPrice } : {}),
    images: imageMeta.map((m) => m.url),
    imageMeta,
    variants: (doc.variants ?? []).map((g) => ({
      type: g.type,
      values: g.values.map((v) => ({
        key: v.key,
        label: { ar: v.label.ar, en: v.label.en },
        ...(v.priceDelta !== undefined ? { priceDelta: v.priceDelta } : {}),
        ...(v.stock !== undefined ? { stock: v.stock } : {}),
      })),
    })),
    hasVariantStock,
    stock: doc.stock,
    isCustomizable: doc.isCustomizable,
    customization: {
      allowText: Boolean(doc.customization?.allowText),
      allowPhoto: Boolean(doc.customization?.allowPhoto),
      maxChars: doc.customization?.maxChars ?? 0,
    },
    active: doc.active,
    featured: doc.featured,
    sortOrder: doc.sortOrder,
    version: doc.version ?? 1,
    hasOrders: orderedIds.has(doc._id.toString()),
    ...(doc.updatedBy ? { updatedBy: doc.updatedBy } : {}),
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

function computeProductStock(
  variants: ProductVariantGroupDoc[],
  fallbackStock: number,
): number {
  const stockGroup = variants.find((g) => g.values.some((v) => v.stock !== undefined));
  if (!stockGroup) return Math.max(0, Math.round(fallbackStock));

  return stockGroup.values.reduce((sum, v) => sum + (v.stock ?? 0), 0);
}

function normalizeVariants(
  rawVariants: AdminProductInput["variants"],
): ProductVariantGroupDoc[] {
  return rawVariants.map((group) => ({
    type: group.type,
    values: group.values.map((v) => ({
      key: v.key,
      label: { ar: v.label.ar, en: v.label.en },
      ...(v.priceDelta !== undefined && v.priceDelta !== null
        ? { priceDelta: v.priceDelta }
        : {}),
      ...(v.stock !== undefined && v.stock !== null ? { stock: v.stock } : {}),
    })),
  }));
}

async function resolveAndVerifyImages(
  rawImages: AdminProductInput["images"],
  existingKeys: Set<string>,
): Promise<{ images: string[]; imageMeta: ProductImageMetaDoc[] }> {
  const imageMeta: ProductImageMetaDoc[] = [];

  for (const img of rawImages) {
    if (img.key) {
      if (!existingKeys.has(img.key)) {
        const check = await verifyS3Object(img.key, "product-image");
        if (!check.ok) {
          throw new AppError("PRODUCT_IMAGE_INVALID", 400, {
            key: img.key,
            reason: check.reason,
          });
        }
      }
      const url = toPublicMediaUrl(img.key);
      imageMeta.push({
        url,
        key: img.key,
        alt: { ar: img.alt?.ar ?? "", en: img.alt?.en ?? "" },
      });
    } else {
      const url = toPublicMediaUrl(img.url);
      imageMeta.push({
        url,
        alt: { ar: img.alt?.ar ?? "", en: img.alt?.en ?? "" },
      });
    }
  }

  return {
    images: imageMeta.map((m) => m.url),
    imageMeta,
  };
}

export async function listAdminProducts(query: AdminProductsQuery): Promise<{
  items: AdminProductDTO[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  await connectDB();

  const filter: Record<string, unknown> = {};
  if (query.category) filter.category = query.category;
  if (query.active === "active") filter.active = true;
  if (query.active === "inactive") filter.active = false;
  if (query.lowStock) filter.stock = { $lte: 3 };

  const search = query.search?.trim();
  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ slug: pattern }, { "name.ar": pattern }, { "name.en": pattern }];
  }

  const skip = (query.page - 1) * query.limit;

  const [total, docs] = await Promise.all([
    ProductModel.countDocuments(filter).exec(),
    ProductModel.find(filter)
      .sort({ sortOrder: 1, createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean<ProductDoc[]>()
      .exec(),
  ]);

  const productIds = docs.map((d) => d._id);
  const orderedProductIds =
    productIds.length > 0
      ? await OrderModel.distinct("items.productId", {
          "items.productId": { $in: productIds },
        }).exec()
      : [];
  const orderedSet = new Set(orderedProductIds.map((id) => String(id)));

  return {
    items: docs.map((doc) => serializeAdminProduct(doc, orderedSet)),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getAdminProductById(id: string): Promise<AdminProductDTO | null> {
  await connectDB();
  const doc = await ProductModel.findById(id).lean<ProductDoc | null>().exec();
  if (!doc) return null;

  const hasOrder = await OrderModel.exists({ "items.productId": doc._id }).exec();
  const orderedSet = new Set(hasOrder ? [doc._id.toString()] : []);
  return serializeAdminProduct(doc, orderedSet);
}

export async function createAdminProduct(
  input: AdminProductInput,
  admin: AuthenticatedAdmin,
): Promise<AdminProductDTO> {
  await connectDB();

  const existing = await ProductModel.exists({ slug: input.slug }).exec();
  if (existing) {
    throw new AppError("SLUG_EXISTS", 409);
  }

  const { images, imageMeta } = await resolveAndVerifyImages(input.images, new Set());
  const variants = normalizeVariants(input.variants);
  const stock = computeProductStock(variants, input.stock);

  const created = await ProductModel.create({
    slug: input.slug,
    category: input.category,
    name: input.name,
    description: input.description,
    price: input.price,
    ...(input.compareAtPrice !== undefined && input.compareAtPrice !== null
      ? { compareAtPrice: input.compareAtPrice }
      : {}),
    images,
    imageMeta,
    variants,
    stock,
    isCustomizable: input.isCustomizable,
    customization: input.isCustomizable
      ? {
          allowText: input.customization.allowText,
          allowPhoto: input.customization.allowPhoto,
          maxChars: input.customization.allowText ? input.customization.maxChars : 0,
        }
      : { allowText: false, allowPhoto: false, maxChars: 0 },
    active: input.active,
    featured: input.featured,
    sortOrder: input.sortOrder,
    version: 1,
    updatedBy: admin.id,
  });

  revalidateTag(CACHE_TAGS.products, "max");
  revalidateTag(CACHE_TAGS.product(created.slug), "max");

  return serializeAdminProduct(created.toObject() as ProductDoc, new Set());
}

export async function updateAdminProduct(
  id: string,
  input: UpdateProductInput,
  admin: AuthenticatedAdmin,
): Promise<AdminProductDTO> {
  await connectDB();

  const current = await ProductModel.findById(id).lean<ProductDoc | null>().exec();
  if (!current) {
    throw new AppError("PRODUCT_NOT_FOUND", 404);
  }

  const currentVersion = current.version ?? 1;
  if (currentVersion !== input.version) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  if (input.slug !== current.slug) {
    const slugConflict = await ProductModel.exists({
      slug: input.slug,
      _id: { $ne: current._id },
    }).exec();
    if (slugConflict) {
      throw new AppError("SLUG_EXISTS", 409);
    }
  }

  const existingKeys = new Set(
    (current.imageMeta ?? []).flatMap((m) => (m.key ? [m.key] : [])),
  );
  const { images, imageMeta } = await resolveAndVerifyImages(input.images, existingKeys);
  const variants = normalizeVariants(input.variants);
  const stock = computeProductStock(variants, input.stock);

  const setFields: Record<string, unknown> = {
    slug: input.slug,
    category: input.category,
    name: input.name,
    description: input.description,
    price: input.price,
    images,
    imageMeta,
    variants,
    stock,
    isCustomizable: input.isCustomizable,
    customization: input.isCustomizable
      ? {
          allowText: input.customization.allowText,
          allowPhoto: input.customization.allowPhoto,
          maxChars: input.customization.allowText ? input.customization.maxChars : 0,
        }
      : { allowText: false, allowPhoto: false, maxChars: 0 },
    active: input.active,
    featured: input.featured,
    sortOrder: input.sortOrder,
    updatedBy: admin.id,
  };

  const unsetFields: Record<string, 1> = {};
  if (input.compareAtPrice !== undefined && input.compareAtPrice !== null) {
    setFields.compareAtPrice = input.compareAtPrice;
  } else {
    unsetFields.compareAtPrice = 1;
  }

  const updated = await ProductModel.findOneAndUpdate(
    {
      _id: id,
      $or: [
        { version: input.version },
        ...(input.version === 1 ? [{ version: { $exists: false } }] : []),
      ],
    },
    {
      $set: setFields,
      ...(Object.keys(unsetFields).length > 0 ? { $unset: unsetFields } : {}),
      $inc: { version: 1 },
    },
    { new: true },
  )
    .lean<ProductDoc | null>()
    .exec();

  if (!updated) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  revalidateTag(CACHE_TAGS.products, "max");
  revalidateTag(CACHE_TAGS.product(current.slug), "max");
  revalidateTag(CACHE_TAGS.product(updated.slug), "max");

  const hasOrder = await OrderModel.exists({ "items.productId": updated._id }).exec();
  return serializeAdminProduct(
    updated,
    new Set(hasOrder ? [updated._id.toString()] : []),
  );
}

export async function quickUpdateProductStock(
  id: string,
  stock: number,
  version: number,
  admin: AuthenticatedAdmin,
): Promise<AdminProductDTO> {
  await connectDB();

  const current = await ProductModel.findById(id).lean<ProductDoc | null>().exec();
  if (!current) {
    throw new AppError("PRODUCT_NOT_FOUND", 404);
  }

  const hasVariantStock = (current.variants ?? []).some((g) =>
    g.values.some((v) => v.stock !== undefined),
  );
  if (hasVariantStock) {
    throw new AppError("VARIANT_STOCK_MANAGED", 400);
  }

  const updated = await ProductModel.findOneAndUpdate(
    {
      _id: id,
      $or: [{ version }, ...(version === 1 ? [{ version: { $exists: false } }] : [])],
    },
    {
      $set: { stock, updatedBy: admin.id },
      $inc: { version: 1 },
    },
    { new: true },
  )
    .lean<ProductDoc | null>()
    .exec();

  if (!updated) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  revalidateTag(CACHE_TAGS.products, "max");
  revalidateTag(CACHE_TAGS.product(updated.slug), "max");

  const hasOrder = await OrderModel.exists({ "items.productId": updated._id }).exec();
  return serializeAdminProduct(
    updated,
    new Set(hasOrder ? [updated._id.toString()] : []),
  );
}

export async function archiveOrDeleteAdminProduct(
  id: string,
  admin: AuthenticatedAdmin,
): Promise<{ action: "archived" | "deleted" }> {
  await connectDB();

  const product = await ProductModel.findById(id).lean<ProductDoc | null>().exec();
  if (!product) {
    throw new AppError("PRODUCT_NOT_FOUND", 404);
  }

  const hasOrders = await OrderModel.exists({
    "items.productId": product._id,
  }).exec();

  if (hasOrders) {
    await ProductModel.updateOne(
      { _id: product._id },
      { $set: { active: false, updatedBy: admin.id }, $inc: { version: 1 } },
    ).exec();
    revalidateTag(CACHE_TAGS.products, "max");
    revalidateTag(CACHE_TAGS.product(product.slug), "max");
    return { action: "archived" };
  }

  if (admin.role !== "owner") {
    throw new AppError("OWNER_REQUIRED_TO_DELETE", 403);
  }

  await ProductModel.deleteOne({ _id: product._id }).exec();
  revalidateTag(CACHE_TAGS.products, "max");
  revalidateTag(CACHE_TAGS.product(product.slug), "max");
  return { action: "deleted" };
}
