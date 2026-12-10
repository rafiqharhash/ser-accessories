import { AppError } from "@/server/errors";
import { randomBytes } from "node:crypto";
import type { ClientSession } from "mongoose";
import { revalidateTag } from "next/cache";
import { CACHE_TAGS } from "@/server/cache-tags";
import { connectDB } from "@/server/db/connection";
import { evaluateCoupon } from "@/server/modules/coupons/evaluate";
import { signOrderToken, verifyOrderToken } from "./token";
import { verifyS3Object } from "@/server/storage/s3";
import {
  calculateOrderTotals,
  normalizeEgyptianPhone,
  type CreateOrderInput,
} from "@/shared/schemas/checkout";
import { CouponModel } from "@/server/db/models/Coupon";
import {
  OrderModel,
  type OrderDoc,
  type OrderItemDoc,
  type OrderStatus,
  type PaymentMethod,
} from "@/server/db/models/Order";
import { ProductModel, type ProductDoc } from "@/server/db/models/Product";
import { SettingsModel, type SettingsDoc } from "@/server/db/models/Settings";
import { ShippingZoneModel, type ShippingZoneDoc } from "@/server/db/models/ShippingZone";
import type { LocalizedText } from "@/shared/types/product";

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

async function generateUniqueOrderNumber(session: ClientSession): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = buildOrderNumberCandidate();
    const exists = await OrderModel.exists({ orderNumber: candidate }).session(session);
    if (!exists) return candidate;
  }
  throw new AppError("ORDER_NUMBER_CONFLICT", 500);
}

function isDuplicateIdempotencyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: number }).code === 11000
  );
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
  const db = await connectDB();

  // Fast-path idempotency check before touching S3 or opening a transaction.
  const existingFast = await OrderModel.findOne({
    idempotencyKey: input.idempotencyKey,
  })
    .lean<OrderDoc | null>()
    .exec();

  if (existingFast) {
    return {
      orderNumber: existingFast.orderNumber,
      token: signOrderToken(existingFast.orderNumber),
      order: serializePublicOrder(existingFast),
      idempotent: true,
    };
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

  let createdDoc: OrderDoc | null = null;
  let replayedDoc: OrderDoc | null = null;

  const session = await db.startSession();
  try {
    await session.withTransaction(async () => {
      const existingInTx = await OrderModel.findOne({
        idempotencyKey: input.idempotencyKey,
      })
        .session(session)
        .lean<OrderDoc | null>()
        .exec();

      if (existingInTx) {
        replayedDoc = existingInTx;
        return;
      }

      const zone = await ShippingZoneModel.findOne({
        active: true,
        $or: [
          { "governorate.en": input.customer.governorate },
          { "governorate.ar": input.customer.governorate },
        ],
      })
        .session(session)
        .lean<ShippingZoneDoc | null>()
        .exec();

      if (!zone) {
        throw new AppError("INVALID_SHIPPING_ZONE", 400);
      }

      const settings = await SettingsModel.findOne({ singletonKey: "default" })
        .session(session)
        .lean<SettingsDoc | null>()
        .exec();

      const uniqueProductIds = Array.from(
        new Set(input.items.map((item) => item.productId)),
      );
      const products = await ProductModel.find({ _id: { $in: uniqueProductIds } })
        .session(session)
        .lean<ProductDoc[]>()
        .exec();

      const productMap = new Map(products.map((p) => [p._id.toString(), p]));
      const productQtyNeeded = new Map<string, number>();
      const variantQtyNeeded = new Map<
        string,
        {
          productId: string;
          type: "size" | "material" | "color";
          key: string;
          qty: number;
        }
      >();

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

      // Atomic stock decrements (overall product stock + any per-variant stock).
      for (const [productId, qty] of productQtyNeeded.entries()) {
        const updatedProduct = await ProductModel.findOneAndUpdate(
          { _id: productId, active: true, stock: { $gte: qty } },
          { $inc: { stock: -qty } },
          { session, new: true },
        ).exec();

        if (!updatedProduct) {
          throw new AppError("INSUFFICIENT_STOCK", 409, { productId });
        }
      }

      for (const req of variantQtyNeeded.values()) {
        const updatedVariant = await ProductModel.findOneAndUpdate(
          {
            _id: req.productId,
            variants: {
              $elemMatch: {
                type: req.type,
                values: { $elemMatch: { key: req.key, stock: { $gte: req.qty } } },
              },
            },
          },
          { $inc: { "variants.$[grp].values.$[val].stock": -req.qty } },
          {
            session,
            arrayFilters: [
              { "grp.type": req.type },
              { "val.key": req.key, "val.stock": { $gte: req.qty } },
            ],
            new: true,
          },
        ).exec();

        if (!updatedVariant) {
          throw new AppError("INSUFFICIENT_VARIANT_STOCK", 409, {
            productId: req.productId,
            variantType: req.type,
            variantKey: req.key,
          });
        }
      }

      const subtotal = orderItems.reduce(
        (sum, line) => sum + line.unitPrice * line.quantity,
        0,
      );

      let discount = 0;
      let appliedCouponCode: string | undefined;

      if (input.couponCode) {
        const couponResult = await evaluateCoupon(input.couponCode, subtotal, session);
        if (!couponResult.ok) {
          throw new AppError(couponResult.code, 400, couponResult.details);
        }

        const couponFilter: Record<string, unknown> = {
          _id: couponResult.coupon._id,
          active: true,
        };
        if (couponResult.coupon.usageLimit !== undefined) {
          couponFilter.usedCount = { $lt: couponResult.coupon.usageLimit };
        }

        const updatedCoupon = await CouponModel.findOneAndUpdate(
          couponFilter,
          { $inc: { usedCount: 1 } },
          { session, new: true },
        ).exec();

        if (!updatedCoupon) {
          throw new AppError("COUPON_USAGE_LIMIT", 400);
        }

        discount = couponResult.discount;
        appliedCouponCode = updatedCoupon.code;
      }

      const totals = calculateOrderTotals({
        subtotal,
        shippingZoneFee: zone.fee,
        freeShippingThreshold: settings?.freeShippingThreshold,
        discount,
      });

      const orderNumber = await generateUniqueOrderNumber(session);

      const [created] = await OrderModel.create(
        [
          {
            ...(options.customerId ? { customerId: options.customerId } : {}),
            orderNumber,
            idempotencyKey: input.idempotencyKey,
            customer: {
              name: input.customer.name,
              phone: input.customer.phone,
              ...(input.customer.email ? { email: input.customer.email } : {}),
              address: input.customer.address,
              governorate: zone.governorate.en,
              governorateLabel: zone.governorate,
            },
            items: orderItems,
            subtotal: totals.subtotal,
            shippingFee: totals.shippingFee,
            discount: totals.discount,
            total: totals.total,
            paymentMethod: input.paymentMethod,
            receiptKey: input.receiptKey,
            ...(appliedCouponCode ? { couponCode: appliedCouponCode } : {}),
            status: "payment_review",
            statusHistory: [{ status: "payment_review", changedAt: new Date() }],
            ...(input.notes ? { notes: input.notes } : {}),
            stockRestored: false,
          },
        ],
        { session },
      );

      createdDoc = created.toObject() as OrderDoc;
    });
  } catch (error) {
    if (isDuplicateIdempotencyError(error)) {
      const winner = await OrderModel.findOne({
        idempotencyKey: input.idempotencyKey,
      })
        .lean<OrderDoc | null>()
        .exec();
      if (winner) {
        return {
          orderNumber: winner.orderNumber,
          token: signOrderToken(winner.orderNumber),
          order: serializePublicOrder(winner),
          idempotent: true,
        };
      }
    }
    throw error;
  } finally {
    await session.endSession();
  }

  if (replayedDoc) {
    const doc = replayedDoc as OrderDoc;
    return {
      orderNumber: doc.orderNumber,
      token: signOrderToken(doc.orderNumber),
      order: serializePublicOrder(doc),
      idempotent: true,
    };
  }

  if (!createdDoc) {
    throw new AppError("INTERNAL_ERROR", 500);
  }

  revalidateTag(CACHE_TAGS.products, "max");
  const finalDoc = createdDoc as OrderDoc;
  return {
    orderNumber: finalDoc.orderNumber,
    token: signOrderToken(finalDoc.orderNumber),
    order: serializePublicOrder(finalDoc),
    idempotent: false,
  };
}

/**
 * Cancels an order inside a transaction and restores product + variant stock
 * and coupon usage count. Designed for Phase 5 admin status transitions.
 */
export async function cancelOrderAndRestoreStock(params: {
  orderId: string;
  expectedVersion?: number;
  fromStatus?: OrderStatus;
  note?: string;
  changedBy?: string;
  changedByName?: string;
}): Promise<PublicOrderDTO> {
  const db = await connectDB();
  let finalDoc: OrderDoc | null = null;

  const session = await db.startSession();
  try {
    await session.withTransaction(async () => {
      const filter: Record<string, unknown> = {
        _id: params.orderId,
        status: params.fromStatus ? params.fromStatus : { $ne: "cancelled" },
        stockRestored: { $ne: true },
      };

      if (params.expectedVersion !== undefined) {
        filter.$or = [
          { version: params.expectedVersion },
          ...(params.expectedVersion === 1 ? [{ version: { $exists: false } }] : []),
        ];
      }

      const updated = await OrderModel.findOneAndUpdate(
        filter,
        {
          $set: { status: "cancelled", stockRestored: true },
          $inc: { version: 1 },
          $push: {
            statusHistory: {
              ...(params.fromStatus ? { fromStatus: params.fromStatus } : {}),
              status: "cancelled",
              ...(params.note ? { note: params.note } : {}),
              ...(params.changedBy ? { changedBy: params.changedBy } : {}),
              ...(params.changedByName ? { changedByName: params.changedByName } : {}),
              changedAt: new Date(),
            },
          },
        },
        { session, new: true },
      )
        .lean<OrderDoc | null>()
        .exec();

      if (!updated) {
        const existing = await OrderModel.findById(params.orderId)
          .session(session)
          .lean<OrderDoc | null>()
          .exec();
        if (!existing) {
          throw new AppError("ORDER_NOT_FOUND", 404);
        }
        if (existing.status === "cancelled" && params.expectedVersion === undefined) {
          finalDoc = existing;
          return;
        }
        if (existing.status === "cancelled" && existing.stockRestored) {
          finalDoc = existing;
          return;
        }
        throw new AppError("VERSION_CONFLICT", 409);
      }

      const productRestore = new Map<string, number>();
      const variantRestore = new Map<
        string,
        {
          productId: string;
          type: "size" | "material" | "color";
          key: string;
          qty: number;
        }
      >();

      for (const item of updated.items) {
        const pid = item.productId.toString();
        productRestore.set(pid, (productRestore.get(pid) ?? 0) + item.quantity);

        for (const variantType of ["size", "material", "color"] as const) {
          const valKey = item.variant?.[variantType];
          if (!valKey) continue;
          const compound = `${pid}::${variantType}::${valKey}`;
          const prev = variantRestore.get(compound);
          variantRestore.set(compound, {
            productId: pid,
            type: variantType,
            key: valKey,
            qty: (prev?.qty ?? 0) + item.quantity,
          });
        }
      }

      for (const [productId, qty] of productRestore.entries()) {
        await ProductModel.updateOne(
          { _id: productId },
          { $inc: { stock: qty } },
          { session },
        ).exec();
      }

      for (const req of variantRestore.values()) {
        await ProductModel.updateOne(
          { _id: req.productId },
          { $inc: { "variants.$[grp].values.$[val].stock": req.qty } },
          {
            session,
            arrayFilters: [
              { "grp.type": req.type },
              { "val.key": req.key, "val.stock": { $type: "number" } },
            ],
          },
        ).exec();
      }

      if (updated.couponCode) {
        await CouponModel.updateOne(
          { code: updated.couponCode, usedCount: { $gt: 0 } },
          { $inc: { usedCount: -1 } },
          { session },
        ).exec();
      }

      finalDoc = updated;
    });
  } finally {
    await session.endSession();
  }

  if (!finalDoc) {
    throw new AppError("ORDER_NOT_FOUND", 404);
  }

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

  await connectDB();
  const doc = await OrderModel.findOne({ orderNumber: normalized })
    .lean<OrderDoc | null>()
    .exec();

  return doc ? serializePublicOrder(doc) : null;
}

export async function trackPublicOrder(
  orderNumber: string,
  rawPhone: string,
): Promise<PublicOrderDTO | null> {
  const normalizedNumber = orderNumber.trim().toUpperCase();
  const normalizedPhone = normalizeEgyptianPhone(rawPhone);
  if (!normalizedNumber || !normalizedPhone) return null;

  await connectDB();
  const doc = await OrderModel.findOne({
    orderNumber: normalizedNumber,
    "customer.phone": normalizedPhone,
  })
    .lean<OrderDoc | null>()
    .exec();

  return doc ? serializePublicOrder(doc) : null;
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

  await connectDB();

  const doc = await OrderModel.findOne({ orderNumber: normalizedNumber })
    .lean<OrderDoc | null>()
    .exec();

  if (!doc) {
    throw new AppError("ORDER_NOT_FOUND", 404);
  }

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
  const currentVersion = doc.version ?? 1;
  const previousHistory = doc.receiptHistory ?? [];
  const lastReplacedAt =
    previousHistory.length > 0
      ? previousHistory[previousHistory.length - 1].replacedAt
      : doc.createdAt;
  const rejectionReason = resolvePublicRejectionReason(doc);

  const updateOps: Record<string, unknown> = {
    $set: {
      receiptKey: params.receiptKey,
      status: "payment_review",
    },
    $unset: { paymentRejectionReason: 1 },
    $inc: { version: 1 },
    $push: {
      statusHistory: {
        fromStatus: "pending_payment",
        status: "payment_review",
        changedBy: "customer",
        changedByName: "Customer",
        changedAt: now,
      },
      ...(doc.receiptKey
        ? {
            receiptHistory: {
              key: doc.receiptKey,
              uploadedAt: lastReplacedAt,
              replacedAt: now,
              ...(rejectionReason ? { rejectionReason } : {}),
            },
          }
        : {}),
    },
  };

  const updated = await OrderModel.findOneAndUpdate(
    {
      _id: doc._id,
      status: "pending_payment",
      $or: [
        { version: currentVersion },
        ...(currentVersion === 1 ? [{ version: { $exists: false } }] : []),
      ],
    },
    updateOps,
    { new: true },
  )
    .lean<OrderDoc | null>()
    .exec();

  if (!updated) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  return serializePublicOrder(updated);
}
