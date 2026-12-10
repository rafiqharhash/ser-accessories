import { AppError } from "@/server/errors";
import { randomBytes } from "node:crypto";
import { revalidateTag } from "next/cache";
import type { Prisma } from "@/generated/prisma/client";
import { CACHE_TAGS } from "@/server/cache-tags";
import { getDb, TX_OPTIONS, type Tx } from "@/server/db/connection";
import { isUniqueViolation } from "@/server/db/errors";
import { newId } from "@/server/db/ids";
import { evaluateCoupon } from "@/server/modules/coupons/evaluate";
import { signOrderToken, verifyOrderToken } from "./token";
import { verifyS3Object } from "@/server/storage/s3";
import {
  calculateOrderTotals,
  normalizeEgyptianPhone,
  type CreateOrderInput,
} from "@/shared/schemas/checkout";
import {
  ORDER_WITH_ITEMS,
  statusHistoryEntry,
  storedStatusHistory,
  toOrderDoc,
  type OrderDoc,
  type OrderItemDoc,
  type OrderStatus,
  type PaymentMethod,
} from "@/server/db/models/Order";
import { toProductDoc } from "@/server/db/models/Product";
import { SETTINGS_ID } from "@/server/db/models/Settings";
import type { LocalizedText } from "@/shared/types/product";
import {
  applyVariantStock,
  lockOrder,
  lockProducts,
  restoreStockForItems,
  type VariantQty,
} from "./stock";

export interface PublicOrderItemDTO {
  slug: string;
  name: LocalizedText;
  image: string;
  unitPrice: number;
  quantity: number;
  variant?: {
    size?: string;
    material?: string;
    color?: string;
  };
  customization?: { type: "text"; text: string } | { type: "photo" };
}

export interface PublicOrderDTO {
  orderNumber: string;
  status: OrderStatus;
  statusHistory: Array<{ status: OrderStatus; changedAt: string }>;
  createdAt: string;
  customerName: string;
  governorate: string;
  governorateLabel?: LocalizedText;
  paymentMethod: PaymentMethod;
  items: PublicOrderItemDTO[];
  subtotal: number;
  shippingFee: number;
  discount: number;
  total: number;
  couponCode?: string;
  rejectionReason?: string;
  tracking?: {
    courier?: string;
    trackingNumber?: string;
  };
}

function resolvePublicRejectionReason(doc: OrderDoc): string | undefined {
  if (doc.status !== "pending_payment") return undefined;
  if (doc.paymentRejectionReason?.trim()) {
    return doc.paymentRejectionReason.trim();
  }
  const history = doc.statusHistory ?? [];
  for (let i = history.length - 1; i >= 0; i--) {
    const entry = history[i];
    if (
      entry.fromStatus === "payment_review" &&
      entry.status === "pending_payment" &&
      entry.note?.trim()
    ) {
      return entry.note.trim();
    }
  }
  return undefined;
}

export function serializePublicOrder(doc: OrderDoc): PublicOrderDTO {
  const rejectionReason = resolvePublicRejectionReason(doc);
  return {
    orderNumber: doc.orderNumber,
    status: doc.status,
    statusHistory: (doc.statusHistory ?? []).map((entry) => ({
      status: entry.status,
      changedAt: new Date(entry.changedAt).toISOString(),
    })),
    createdAt: new Date(doc.createdAt).toISOString(),
    customerName: doc.customer.name,
    governorate: doc.customer.governorate,
    ...(doc.customer.governorateLabel
      ? {
          governorateLabel: {
            ar: doc.customer.governorateLabel.ar,
            en: doc.customer.governorateLabel.en,
          },
        }
      : {}),
    paymentMethod: doc.paymentMethod,
    items: (doc.items ?? []).map((item) => ({
      slug: item.slug,
      name: { ar: item.name.ar, en: item.name.en },
      image: item.image,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      ...(item.variant &&
      (item.variant.size || item.variant.material || item.variant.color)
        ? {
            variant: {
              ...(item.variant.size ? { size: item.variant.size } : {}),
              ...(item.variant.material ? { material: item.variant.material } : {}),
              ...(item.variant.color ? { color: item.variant.color } : {}),
            },
          }
        : {}),
      ...(item.customization
        ? item.customization.type === "text" && item.customization.text
          ? { customization: { type: "text" as const, text: item.customization.text } }
          : { customization: { type: "photo" as const } }
        : {}),
    })),
    subtotal: doc.subtotal,
    shippingFee: doc.shippingFee,
    discount: doc.discount,
    total: doc.total,
    ...(doc.couponCode ? { couponCode: doc.couponCode } : {}),
    ...(rejectionReason ? { rejectionReason } : {}),
    ...(doc.tracking?.courier || doc.tracking?.trackingNumber
      ? {
          tracking: {
            ...(doc.tracking.courier ? { courier: doc.tracking.courier } : {}),
            ...(doc.tracking.trackingNumber
              ? { trackingNumber: doc.tracking.trackingNumber }
              : {}),
          },
        }
      : {}),
  };
}

const ORDER_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function buildOrderNumberCandidate(now = new Date()): string {
  const yy = String(now.getUTCFullYear()).slice(-2);
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(now.getUTCDate()).padStart(2, "0");
  const bytes = randomBytes(4);
  let suffix = "";
  for (let i = 0; i < 4; i++) {
    suffix += ORDER_CODE_ALPHABET[bytes[i] % ORDER_CODE_ALPHABET.length];
  }
  return `SER-${yy}${mm}${dd}-${suffix}`;
}

async function generateUniqueOrderNumber(tx: Tx): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = buildOrderNumberCandidate();
    const exists = await tx.order.findUnique({
      where: { orderNumber: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }
  throw new AppError("ORDER_NUMBER_CONFLICT", 500);
}

async function findOrderByIdempotencyKey(
  db: Tx,
  idempotencyKey: string,
): Promise<OrderDoc | null> {
  const row = await db.order.findUnique({
    where: { idempotencyKey },
    include: ORDER_WITH_ITEMS,
  });
  return row ? toOrderDoc(row) : null;
}

function replayResult(doc: OrderDoc) {
  return {
    orderNumber: doc.orderNumber,
    token: signOrderToken(doc.orderNumber),
    order: serializePublicOrder(doc),
    idempotent: true,
  };
}

export async function createOrder(
  input: CreateOrderInput,
  options: { customerId?: string } = {},
): Promise<{
  orderNumber: string;
  token: string;
  order: PublicOrderDTO;
  idempotent: boolean;
}> {
  const db = getDb();

  // Fast-path idempotency check before touching S3 or opening a transaction.
  const existingFast = await findOrderByIdempotencyKey(db, input.idempotencyKey);
  if (existingFast) {
    return replayResult(existingFast);
  }

  // Verify S3 objects exist and obey size/type/prefix rules before starting DB transaction.
  const receiptCheck = await verifyS3Object(input.receiptKey, "receipt");
  if (!receiptCheck.ok) {
    throw new AppError("RECEIPT_INVALID", 400, { reason: receiptCheck.reason });
  }

  const photoKeys = Array.from(
    new Set(
      input.items.flatMap((item) =>
        item.customization?.type === "photo" ? [item.customization.photoKey] : [],
      ),
    ),
  );

  for (const photoKey of photoKeys) {
    const photoCheck = await verifyS3Object(photoKey, "custom-photo");
    if (!photoCheck.ok) {
      throw new AppError("CUSTOM_PHOTO_INVALID", 400, {
        photoKey,
        reason: photoCheck.reason,
      });
    }
  }

  let result: { doc: OrderDoc; replayed: boolean };
  try {
    result = await db.$transaction(async (tx) => {
      const existingInTx = await findOrderByIdempotencyKey(tx, input.idempotencyKey);
      if (existingInTx) {
        return { doc: existingInTx, replayed: true };
      }

      const zone = await tx.shippingZone.findFirst({
        where: {
          active: true,
          OR: [
            { governorateEn: input.customer.governorate },
            { governorateAr: input.customer.governorate },
          ],
        },
      });

      if (!zone) {
        throw new AppError("INVALID_SHIPPING_ZONE", 400);
      }

      const settings = await tx.settings.findUnique({
        where: { id: SETTINGS_ID },
        select: { freeShippingThreshold: true },
      });

      const uniqueProductIds = Array.from(
        new Set(input.items.map((item) => item.productId)),
      );
      // Lock the products first: stock checks below then see committed, stable values.
      await lockProducts(tx, uniqueProductIds);
      const productRows = await tx.product.findMany({
        where: { id: { in: uniqueProductIds } },
      });

      const productMap = new Map(productRows.map((row) => [row.id, toProductDoc(row)]));
      const productQtyNeeded = new Map<string, number>();
      const variantQtyNeeded = new Map<string, VariantQty>();

      const orderItems: OrderItemDoc[] = [];

      for (const item of input.items) {
        const product = productMap.get(item.productId);
        if (!product || !product.active) {
          throw new AppError("PRODUCT_UNAVAILABLE", 400, {
            productId: item.productId,
          });
        }

        // Validate customization against product rules.
        if (item.customization) {
          if (!product.isCustomizable) {
            throw new AppError("CUSTOMIZATION_NOT_ALLOWED", 400, {
              slug: product.slug,
            });
          }
          if (item.customization.type === "text") {
            const trimmed = item.customization.text.trim();
            if (
              !product.customization?.allowText ||
              trimmed.length === 0 ||
              trimmed.length > product.customization.maxChars
            ) {
              throw new AppError("INVALID_CUSTOMIZATION", 400, {
                slug: product.slug,
              });
            }
          } else if (!product.customization?.allowPhoto) {
            throw new AppError("INVALID_CUSTOMIZATION", 400, {
              slug: product.slug,
            });
          }
        }

        // Validate selected variants and compute server unitPrice.
        let unitPrice = product.price;
        const groupMap = new Map(
          (product.variants ?? []).map((group) => [group.type, group]),
        );

        for (const variantType of ["size", "material", "color"] as const) {
          const group = groupMap.get(variantType);
          const selectedKey = item.variant?.[variantType];

          if (group && group.values.length > 0) {
            if (!selectedKey) {
              throw new AppError("INVALID_VARIANT", 400, {
                slug: product.slug,
                variantType,
              });
            }
            const matched = group.values.find((v) => v.key === selectedKey);
            if (!matched) {
              throw new AppError("INVALID_VARIANT", 400, {
                slug: product.slug,
                variantType,
              });
            }
            if (matched.priceDelta) {
              unitPrice += matched.priceDelta;
            }
            if (matched.stock !== undefined) {
              const compoundKey = `${item.productId}::${variantType}::${matched.key}`;
              const prev = variantQtyNeeded.get(compoundKey);
              variantQtyNeeded.set(compoundKey, {
                productId: item.productId,
                type: variantType,
                key: matched.key,
                qty: (prev?.qty ?? 0) + item.quantity,
              });
            }
          } else if (selectedKey) {
            throw new AppError("INVALID_VARIANT", 400, {
              slug: product.slug,
              variantType,
            });
          }
        }

        productQtyNeeded.set(
          item.productId,
          (productQtyNeeded.get(item.productId) ?? 0) + item.quantity,
        );

        const hasVariant = Boolean(
          item.variant?.size || item.variant?.material || item.variant?.color,
        );

        orderItems.push({
          productId: product._id,
          slug: product.slug,
          name: { ar: product.name.ar, en: product.name.en },
          image: product.images[0] ?? "/images/placeholder.svg",
          unitPrice: Math.max(0, Math.round(unitPrice)),
          quantity: item.quantity,
          ...(hasVariant
            ? {
                variant: {
                  ...(item.variant?.size ? { size: item.variant.size } : {}),
                  ...(item.variant?.material ? { material: item.variant.material } : {}),
                  ...(item.variant?.color ? { color: item.variant.color } : {}),
                },
              }
            : {}),
          ...(item.customization
            ? item.customization.type === "text"
              ? {
                  customization: {
                    type: "text" as const,
                    text: item.customization.text.trim(),
                  },
                }
              : {
                  customization: {
                    type: "photo" as const,
                    photoKey: item.customization.photoKey,
                  },
                }
            : {}),
        });
      }

      // Stock decrements (overall product stock + any per-variant stock).
      for (const [productId, qty] of productQtyNeeded.entries()) {
        const updated = await tx.product.updateMany({
          where: { id: productId, active: true, stock: { gte: qty } },
          data: { stock: { decrement: qty } },
        });

        if (updated.count === 0) {
          throw new AppError("INSUFFICIENT_STOCK", 409, { productId });
        }
      }

      const failedVariant = await applyVariantStock(tx, variantQtyNeeded.values(), -1);
      if (failedVariant) {
        throw new AppError("INSUFFICIENT_VARIANT_STOCK", 409, {
          productId: failedVariant.productId,
          variantType: failedVariant.type,
          variantKey: failedVariant.key,
        });
      }

      const subtotal = orderItems.reduce(
        (sum, line) => sum + line.unitPrice * line.quantity,
        0,
      );

      let discount = 0;
      let appliedCouponCode: string | undefined;

      if (input.couponCode) {
        const couponResult = await evaluateCoupon(input.couponCode, subtotal, tx);
        if (!couponResult.ok) {
          throw new AppError(couponResult.code, 400, couponResult.details);
        }

        const updatedCoupon = await tx.coupon.updateMany({
          where: {
            id: couponResult.coupon._id,
            active: true,
            ...(couponResult.coupon.usageLimit !== undefined
              ? { usedCount: { lt: couponResult.coupon.usageLimit } }
              : {}),
          },
          data: { usedCount: { increment: 1 } },
        });

        if (updatedCoupon.count === 0) {
          throw new AppError("COUPON_USAGE_LIMIT", 400);
        }

        discount = couponResult.discount;
        appliedCouponCode = couponResult.coupon.code;
      }

      const totals = calculateOrderTotals({
        subtotal,
        shippingZoneFee: zone.fee,
        freeShippingThreshold: settings?.freeShippingThreshold ?? undefined,
        discount,
      });

      const orderNumber = await generateUniqueOrderNumber(tx);

      const created = await tx.order.create({
        data: {
          id: newId(),
          ...(options.customerId ? { customerId: options.customerId } : {}),
          orderNumber,
          idempotencyKey: input.idempotencyKey,
          customerName: input.customer.name,
          customerPhone: input.customer.phone,
          customerEmail: input.customer.email?.toLowerCase() || null,
          customerAddress: input.customer.address,
          governorate: zone.governorateEn,
          governorateAr: zone.governorateAr,
          governorateEn: zone.governorateEn,
          subtotal: totals.subtotal,
          shippingFee: totals.shippingFee,
          discount: totals.discount,
          total: totals.total,
          paymentMethod: input.paymentMethod,
          receiptKey: input.receiptKey,
          receiptHistory: [],
          couponCode: appliedCouponCode ?? null,
          status: "payment_review",
          statusHistory: [statusHistoryEntry({ status: "payment_review" })],
          internalNotes: [],
          notes: input.notes || null,
          stockRestored: false,
          items: {
            create: orderItems.map((line, position) => ({
              id: newId(),
              position,
              productId: line.productId,
              slug: line.slug,
              nameAr: line.name.ar,
              nameEn: line.name.en,
              image: line.image,
              unitPrice: line.unitPrice,
              quantity: line.quantity,
              ...(line.variant ? { variant: line.variant } : {}),
              ...(line.customization ? { customization: { ...line.customization } } : {}),
            })),
          },
        },
        include: ORDER_WITH_ITEMS,
      });

      return { doc: toOrderDoc(created), replayed: false };
    }, TX_OPTIONS);
  } catch (error) {
    // A concurrent request with the same idempotency key won the race.
    if (isUniqueViolation(error)) {
      const winner = await findOrderByIdempotencyKey(db, input.idempotencyKey);
      if (winner) {
        return replayResult(winner);
      }
    }
    throw error;
  }

  if (result.replayed) {
    return replayResult(result.doc);
  }

  revalidateTag(CACHE_TAGS.products, "max");
  return {
    orderNumber: result.doc.orderNumber,
    token: signOrderToken(result.doc.orderNumber),
    order: serializePublicOrder(result.doc),
    idempotent: false,
  };
}

/**
 * Cancels an order inside a transaction and restores product + variant stock
 * and coupon usage count. Used by admin status transitions and order expiry.
 */
export async function cancelOrderAndRestoreStock(params: {
  orderId: string;
  expectedVersion?: number;
  fromStatus?: OrderStatus;
  note?: string;
  changedBy?: string;
  changedByName?: string;
}): Promise<PublicOrderDTO> {
  const db = getDb();

  const finalDoc = await db.$transaction(async (tx) => {
    await lockOrder(tx, params.orderId);
    const existingRow = await tx.order.findUnique({
      where: { id: params.orderId },
      include: ORDER_WITH_ITEMS,
    });
    if (!existingRow) {
      throw new AppError("ORDER_NOT_FOUND", 404);
    }
    const existing = toOrderDoc(existingRow);

    const statusMatches = params.fromStatus
      ? existing.status === params.fromStatus
      : existing.status !== "cancelled";
    const versionMatches =
      params.expectedVersion === undefined || existing.version === params.expectedVersion;

    if (!statusMatches || existing.stockRestored || !versionMatches) {
      if (existing.status === "cancelled" && params.expectedVersion === undefined) {
        return existing;
      }
      if (existing.status === "cancelled" && existing.stockRestored) {
        return existing;
      }
      throw new AppError("VERSION_CONFLICT", 409);
    }

    const updatedRow = await tx.order.update({
      where: { id: params.orderId },
      data: {
        status: "cancelled",
        stockRestored: true,
        version: { increment: 1 },
        statusHistory: [
          ...storedStatusHistory(existingRow),
          statusHistoryEntry({
            fromStatus: params.fromStatus,
            status: "cancelled",
            note: params.note,
            changedBy: params.changedBy,
            changedByName: params.changedByName,
          }),
        ] as unknown as Prisma.InputJsonValue,
      },
      include: ORDER_WITH_ITEMS,
    });
    const updated = toOrderDoc(updatedRow);

    await restoreStockForItems(tx, updated.items);

    if (updated.couponCode) {
      await tx.coupon.updateMany({
        where: { code: updated.couponCode, usedCount: { gt: 0 } },
        data: { usedCount: { decrement: 1 } },
      });
    }

    return updated;
  }, TX_OPTIONS);

  revalidateTag(CACHE_TAGS.products, "max");
  return serializePublicOrder(finalDoc);
}

export async function getPublicOrderByNumberAndToken(
  orderNumber: string,
  token: string | undefined,
): Promise<PublicOrderDTO | null> {
  const normalized = orderNumber.trim().toUpperCase();
  if (!normalized || !verifyOrderToken(normalized, token)) {
    return null;
  }

  const row = await getDb().order.findUnique({
    where: { orderNumber: normalized },
    include: ORDER_WITH_ITEMS,
  });

  return row ? serializePublicOrder(toOrderDoc(row)) : null;
}

export async function trackPublicOrder(
  orderNumber: string,
  rawPhone: string,
): Promise<PublicOrderDTO | null> {
  const normalizedNumber = orderNumber.trim().toUpperCase();
  const normalizedPhone = normalizeEgyptianPhone(rawPhone);
  if (!normalizedNumber || !normalizedPhone) return null;

  const row = await getDb().order.findFirst({
    where: { orderNumber: normalizedNumber, customerPhone: normalizedPhone },
    include: ORDER_WITH_ITEMS,
  });

  return row ? serializePublicOrder(toOrderDoc(row)) : null;
}

export async function reuploadOrderReceipt(params: {
  orderNumber: string;
  receiptKey: string;
  token?: string;
  phone?: string;
}): Promise<PublicOrderDTO> {
  const normalizedNumber = params.orderNumber.trim().toUpperCase();
  if (!normalizedNumber) {
    throw new AppError("ORDER_NOT_FOUND", 404);
  }

  const tokenOk = verifyOrderToken(normalizedNumber, params.token);
  const normalizedPhone = params.phone ? normalizeEgyptianPhone(params.phone) : undefined;

  if (!tokenOk && !normalizedPhone) {
    throw new AppError("UNAUTHORIZED", 401);
  }

  const db = getDb();
  const row = await db.order.findUnique({
    where: { orderNumber: normalizedNumber },
    include: ORDER_WITH_ITEMS,
  });

  if (!row) {
    throw new AppError("ORDER_NOT_FOUND", 404);
  }
  const doc = toOrderDoc(row);

  if (!tokenOk && doc.customer.phone !== normalizedPhone) {
    // Do not leak order existence on phone mismatch.
    throw new AppError("ORDER_NOT_FOUND", 404);
  }

  if (doc.status !== "pending_payment") {
    throw new AppError("ORDER_NOT_AWAITING_PAYMENT", 409);
  }

  if (doc.receiptKey && doc.receiptKey === params.receiptKey) {
    throw new AppError("SAME_RECEIPT_KEY", 400);
  }

  const receiptCheck = await verifyS3Object(params.receiptKey, "receipt");
  if (!receiptCheck.ok) {
    throw new AppError("RECEIPT_INVALID", 400, { reason: receiptCheck.reason });
  }

  const now = new Date();
  const previousHistory = doc.receiptHistory ?? [];
  const lastReplacedAt =
    previousHistory.length > 0
      ? previousHistory[previousHistory.length - 1].replacedAt
      : doc.createdAt;
  const rejectionReason = resolvePublicRejectionReason(doc);

  const receiptHistory = previousHistory.map((entry) => ({
    ...entry,
    uploadedAt: entry.uploadedAt.toISOString(),
    replacedAt: entry.replacedAt.toISOString(),
  }));
  if (doc.receiptKey) {
    receiptHistory.push({
      key: doc.receiptKey,
      uploadedAt: lastReplacedAt.toISOString(),
      replacedAt: now.toISOString(),
      ...(rejectionReason ? { rejectionReason } : {}),
    });
  }

  // Optimistic concurrency: only applies while the order is unchanged since it was read.
  const updated = await db.order.updateMany({
    where: { id: doc._id, status: "pending_payment", version: doc.version },
    data: {
      receiptKey: params.receiptKey,
      status: "payment_review",
      paymentRejectionReason: null,
      version: { increment: 1 },
      statusHistory: [
        ...storedStatusHistory(row),
        statusHistoryEntry({
          fromStatus: "pending_payment",
          status: "payment_review",
          changedBy: "customer",
          changedByName: "Customer",
          changedAt: now,
        }),
      ] as unknown as Prisma.InputJsonValue,
      receiptHistory: receiptHistory as unknown as Prisma.InputJsonValue,
    },
  });

  if (updated.count === 0) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  const fresh = await db.order.findUnique({
    where: { id: doc._id },
    include: ORDER_WITH_ITEMS,
  });
  if (!fresh) {
    throw new AppError("ORDER_NOT_FOUND", 404);
  }
  return serializePublicOrder(toOrderDoc(fresh));
}
