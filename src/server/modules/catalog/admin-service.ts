import { AppError } from "@/server/errors";
import { revalidateTag } from "next/cache";
import type { AuthenticatedAdmin } from "@/server/auth/admin/guard";
import { CACHE_TAGS } from "@/server/cache-tags";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/server/db/connection";
import { newId } from "@/server/db/ids";
import { verifyS3Object } from "@/server/storage/s3";
import type {
  AdminProductInput,
  AdminProductsQuery,
  UpdateProductInput,
} from "@/shared/schemas/admin-catalog";
import { toPublicMediaUrl } from "@/shared/schemas/upload";
import {
  productColumns,
  toProductDoc,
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

/** Whether any order line refers to this product. */
async function productHasOrders(productId: string): Promise<boolean> {
  const line = await getDb().orderItem.findFirst({
    where: { productId },
    select: { id: true },
  });
  return line !== null;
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

function customizationFor(input: AdminProductInput): ProductDoc["customization"] {
  return input.isCustomizable
    ? {
        allowText: input.customization.allowText,
        allowPhoto: input.customization.allowPhoto,
        maxChars: input.customization.allowText ? input.customization.maxChars : 0,
      }
    : { allowText: false, allowPhoto: false, maxChars: 0 };
}

function toProductData(
  doc: Parameters<typeof productColumns>[0],
): Omit<Prisma.ProductCreateInput, "id"> {
  const columns = productColumns(doc);
  return {
    ...columns,
    images: columns.images as Prisma.InputJsonValue,
    imageMeta: columns.imageMeta as unknown as Prisma.InputJsonValue,
    variants: columns.variants as unknown as Prisma.InputJsonValue,
  };
}

export async function listAdminProducts(query: AdminProductsQuery): Promise<{
  items: AdminProductDTO[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const db = getDb();
  const where: Prisma.ProductWhereInput = {};
  if (query.category) where.category = query.category;
  if (query.active === "active") where.active = true;
  if (query.active === "inactive") where.active = false;
  if (query.lowStock) where.stock = { lte: 3 };

  const search = query.search?.trim();
  if (search) {
    where.OR = [
      { slug: { contains: search } },
      { nameAr: { contains: search } },
      { nameEn: { contains: search } },
    ];
  }

  const skip = (query.page - 1) * query.limit;

  const [total, rows] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
      skip,
      take: query.limit,
    }),
  ]);
  const docs = rows.map(toProductDoc);

  const productIds = docs.map((d) => d._id);
  const orderedLines =
    productIds.length > 0
      ? await db.orderItem.findMany({
          where: { productId: { in: productIds } },
          distinct: ["productId"],
          select: { productId: true },
        })
      : [];
  const orderedSet = new Set(orderedLines.map((line) => line.productId));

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
  const row = await getDb().product.findUnique({ where: { id } });
  if (!row) return null;

  const doc = toProductDoc(row);
  const orderedSet = new Set((await productHasOrders(doc._id)) ? [doc._id] : []);
  return serializeAdminProduct(doc, orderedSet);
}

export async function createAdminProduct(
  input: AdminProductInput,
  admin: AuthenticatedAdmin,
): Promise<AdminProductDTO> {
  const db = getDb();

  const existing = await db.product.findUnique({
    where: { slug: input.slug },
    select: { id: true },
  });
  if (existing) {
    throw new AppError("SLUG_EXISTS", 409);
  }

  const { images, imageMeta } = await resolveAndVerifyImages(input.images, new Set());
  const variants = normalizeVariants(input.variants);
  const stock = computeProductStock(variants, input.stock);

  const created = await db.product.create({
    data: {
      id: newId(),
      ...toProductData({
        slug: input.slug,
        category: input.category,
        name: input.name,
        description: input.description,
        price: input.price,
        compareAtPrice: input.compareAtPrice ?? undefined,
        images,
        imageMeta,
        variants,
        stock,
        isCustomizable: input.isCustomizable,
        customization: customizationFor(input),
        active: input.active,
        featured: input.featured,
        sortOrder: input.sortOrder,
      }),
      version: 1,
      updatedBy: admin.id,
    },
  });

  revalidateTag(CACHE_TAGS.products, "max");
  revalidateTag(CACHE_TAGS.product(created.slug), "max");

  return serializeAdminProduct(toProductDoc(created), new Set());
}

export async function updateAdminProduct(
  id: string,
  input: UpdateProductInput,
  admin: AuthenticatedAdmin,
): Promise<AdminProductDTO> {
  const db = getDb();

  const currentRow = await db.product.findUnique({ where: { id } });
  if (!currentRow) {
    throw new AppError("PRODUCT_NOT_FOUND", 404);
  }
  const current = toProductDoc(currentRow);

  if (current.version !== input.version) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  if (input.slug !== current.slug) {
    const slugConflict = await db.product.findFirst({
      where: { slug: input.slug, id: { not: current._id } },
      select: { id: true },
    });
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

  const result = await db.product.updateMany({
    where: { id, version: input.version },
    data: {
      ...toProductData({
        slug: input.slug,
        category: input.category,
        name: input.name,
        description: input.description,
        price: input.price,
        compareAtPrice: input.compareAtPrice ?? undefined,
        images,
        imageMeta,
        variants,
        stock,
        isCustomizable: input.isCustomizable,
        customization: customizationFor(input),
        active: input.active,
        featured: input.featured,
        sortOrder: input.sortOrder,
      }),
      updatedBy: admin.id,
      version: { increment: 1 },
    },
  });

  if (result.count === 0) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  const updatedRow = await db.product.findUnique({ where: { id } });
  if (!updatedRow) {
    throw new AppError("PRODUCT_NOT_FOUND", 404);
  }
  const updated = toProductDoc(updatedRow);

  revalidateTag(CACHE_TAGS.products, "max");
  revalidateTag(CACHE_TAGS.product(current.slug), "max");
  revalidateTag(CACHE_TAGS.product(updated.slug), "max");

  return serializeAdminProduct(
    updated,
    new Set((await productHasOrders(updated._id)) ? [updated._id] : []),
  );
}

export async function quickUpdateProductStock(
  id: string,
  stock: number,
  version: number,
  admin: AuthenticatedAdmin,
): Promise<AdminProductDTO> {
  const db = getDb();

  const currentRow = await db.product.findUnique({ where: { id } });
  if (!currentRow) {
    throw new AppError("PRODUCT_NOT_FOUND", 404);
  }
  const current = toProductDoc(currentRow);

  const hasVariantStock = (current.variants ?? []).some((g) =>
    g.values.some((v) => v.stock !== undefined),
  );
  if (hasVariantStock) {
    throw new AppError("VARIANT_STOCK_MANAGED", 400);
  }

  const result = await db.product.updateMany({
    where: { id, version },
    data: { stock, updatedBy: admin.id, version: { increment: 1 } },
  });

  if (result.count === 0) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  const updatedRow = await db.product.findUnique({ where: { id } });
  if (!updatedRow) {
    throw new AppError("PRODUCT_NOT_FOUND", 404);
  }
  const updated = toProductDoc(updatedRow);

  revalidateTag(CACHE_TAGS.products, "max");
  revalidateTag(CACHE_TAGS.product(updated.slug), "max");

  return serializeAdminProduct(
    updated,
    new Set((await productHasOrders(updated._id)) ? [updated._id] : []),
  );
}

export async function archiveOrDeleteAdminProduct(
  id: string,
  admin: AuthenticatedAdmin,
): Promise<{ action: "archived" | "deleted" }> {
  const db = getDb();

  const product = await db.product.findUnique({
    where: { id },
    select: { id: true, slug: true },
  });
  if (!product) {
    throw new AppError("PRODUCT_NOT_FOUND", 404);
  }

  if (await productHasOrders(product.id)) {
    await db.product.update({
      where: { id: product.id },
      data: { active: false, updatedBy: admin.id, version: { increment: 1 } },
    });
    revalidateTag(CACHE_TAGS.products, "max");
    revalidateTag(CACHE_TAGS.product(product.slug), "max");
    return { action: "archived" };
  }

  if (admin.role !== "owner") {
    throw new AppError("OWNER_REQUIRED_TO_DELETE", 403);
  }

  await db.product.delete({ where: { id: product.id } });
  revalidateTag(CACHE_TAGS.products, "max");
  revalidateTag(CACHE_TAGS.product(product.slug), "max");
  return { action: "deleted" };
}
