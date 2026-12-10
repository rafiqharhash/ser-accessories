import type { Order, OrderItem, Prisma } from "@/generated/prisma/client";
import type { LocalizedText } from "@/shared/types/product";
import { jsonArray, jsonObject, opt, toDate } from "./_util";

export type PaymentMethod = "instapay" | "vodafone_cash";
export type OrderStatus =
  | "pending_payment"
  | "payment_review"
  | "confirmed"
  | "preparing"
  | "shipped"
  | "delivered"
  | "cancelled";

export interface OrderItemCustomizationDoc {
  type: "text" | "photo";
  text?: string;
  photoKey?: string;
}

export interface OrderItemDoc {
  productId: string;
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
  customization?: OrderItemCustomizationDoc;
}

export interface OrderStatusHistoryDoc {
  fromStatus?: OrderStatus;
  status: OrderStatus;
  note?: string;
  changedBy?: string;
  changedByName?: string;
  changedAt: Date;
}

export interface OrderInternalNoteDoc {
  _id?: string;
  text: string;
  authorId: string;
  authorName: string;
  createdAt: Date;
}

export interface OrderTrackingDoc {
  courier?: string;
  trackingNumber?: string;
  shippedAt?: Date;
}

export interface OrderReceiptHistoryDoc {
  key: string;
  uploadedAt: Date;
  replacedAt: Date;
  rejectionReason?: string;
}

export interface OrderDoc {
  _id: string;
  orderNumber: string;
  /** Set when a signed-in customer placed the order. */
  customerId?: string;
  customer: {
    name: string;
    phone: string;
    email?: string;
    address: string;
    governorate: string;
    governorateLabel?: LocalizedText;
  };
  items: OrderItemDoc[];
  subtotal: number;
  shippingFee: number;
  discount: number;
  total: number;
  paymentMethod: PaymentMethod;
  receiptKey?: string;
  receiptHistory?: OrderReceiptHistoryDoc[];
  paymentRejectionReason?: string;
  couponCode?: string;
  idempotencyKey?: string;
  stockRestored: boolean;
  status: OrderStatus;
  statusHistory: OrderStatusHistoryDoc[];
  internalNotes: OrderInternalNoteDoc[];
  tracking?: OrderTrackingDoc;
  version: number;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Load an order together with its lines, in their original order. */
export const ORDER_WITH_ITEMS = {
  items: { orderBy: { position: "asc" } },
} as const satisfies Prisma.OrderInclude;

export type OrderRow = Order & { items?: OrderItem[] };

export function toOrderItemDoc(row: OrderItem): OrderItemDoc {
  const variant = jsonObject<OrderItemDoc["variant"]>(row.variant);
  const customization = jsonObject<OrderItemCustomizationDoc>(row.customization);
  return {
    productId: row.productId,
    slug: row.slug,
    name: { ar: row.nameAr, en: row.nameEn },
    image: row.image,
    unitPrice: row.unitPrice,
    quantity: row.quantity,
    ...(variant ? { variant } : {}),
    ...(customization ? { customization } : {}),
  };
}

/** Status history as stored in JSON (dates as ISO strings). */
export type StoredStatusHistoryEntry = Omit<OrderStatusHistoryDoc, "changedAt"> & {
  changedAt: string;
};
type StoredNote = Omit<OrderInternalNoteDoc, "createdAt" | "_id"> & {
  id?: string;
  createdAt: string;
};
type StoredReceipt = Omit<OrderReceiptHistoryDoc, "uploadedAt" | "replacedAt"> & {
  uploadedAt: string;
  replacedAt: string;
};
type StoredTracking = Omit<OrderTrackingDoc, "shippedAt"> & { shippedAt?: string };

/**
 * Maps an `orders` row (with `items` when loaded) to the document shape the services use.
 * Without `items`, the order's `items` list is empty.
 */
export function toOrderDoc(row: OrderRow): OrderDoc {
  const tracking = jsonObject<StoredTracking>(row.tracking);
  return {
    _id: row.id,
    orderNumber: row.orderNumber,
    customerId: opt(row.customerId),
    customer: {
      name: row.customerName,
      phone: row.customerPhone,
      email: opt(row.customerEmail),
      address: row.customerAddress,
      governorate: row.governorate,
      ...(row.governorateAr !== null && row.governorateEn !== null
        ? { governorateLabel: { ar: row.governorateAr, en: row.governorateEn } }
        : {}),
    },
    items: (row.items ?? []).map(toOrderItemDoc),
    subtotal: row.subtotal,
    shippingFee: row.shippingFee,
    discount: row.discount,
    total: row.total,
    paymentMethod: row.paymentMethod,
    receiptKey: opt(row.receiptKey),
    receiptHistory: jsonArray<StoredReceipt>(row.receiptHistory).map((entry) => ({
      ...entry,
      uploadedAt: toDate(entry.uploadedAt),
      replacedAt: toDate(entry.replacedAt),
    })),
    paymentRejectionReason: opt(row.paymentRejectionReason),
    couponCode: opt(row.couponCode),
    idempotencyKey: opt(row.idempotencyKey),
    stockRestored: row.stockRestored,
    status: row.status,
    statusHistory: jsonArray<StoredStatusHistoryEntry>(row.statusHistory).map(
      (entry) => ({ ...entry, changedAt: toDate(entry.changedAt) }),
    ),
    internalNotes: jsonArray<StoredNote>(row.internalNotes).map(({ id, ...note }) => ({
      ...note,
      ...(id ? { _id: id } : {}),
      createdAt: toDate(note.createdAt),
    })),
    ...(tracking
      ? {
          tracking: {
            ...(tracking.courier ? { courier: tracking.courier } : {}),
            ...(tracking.trackingNumber
              ? { trackingNumber: tracking.trackingNumber }
              : {}),
            ...(tracking.shippedAt ? { shippedAt: toDate(tracking.shippedAt) } : {}),
          },
        }
      : {}),
    version: row.version,
    notes: opt(row.notes),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** A status history entry ready to append to the JSON column. */
export function statusHistoryEntry(
  entry: Omit<OrderStatusHistoryDoc, "changedAt"> & { changedAt?: Date },
): StoredStatusHistoryEntry {
  return {
    ...(entry.fromStatus ? { fromStatus: entry.fromStatus } : {}),
    status: entry.status,
    ...(entry.note ? { note: entry.note } : {}),
    ...(entry.changedBy ? { changedBy: entry.changedBy } : {}),
    ...(entry.changedByName ? { changedByName: entry.changedByName } : {}),
    changedAt: (entry.changedAt ?? new Date()).toISOString(),
  };
}

/** The status history column of a row, as stored. */
export function storedStatusHistory(row: Pick<Order, "statusHistory">) {
  return jsonArray<StoredStatusHistoryEntry>(row.statusHistory);
}
