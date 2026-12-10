import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { LocalizedText } from "@/shared/types/product";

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
  productId: Types.ObjectId;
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
  _id?: Types.ObjectId;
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
  _id: Types.ObjectId;
  orderNumber: string;
  /** Set when a signed-in customer placed the order. */
  customerId?: Types.ObjectId;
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

const localizedTextSchema = new Schema<LocalizedText>(
  {
    ar: { type: String, required: true },
    en: { type: String, required: true },
  },
  { _id: false },
);

const orderItemCustomizationSchema = new Schema<OrderItemCustomizationDoc>(
  {
    type: { type: String, enum: ["text", "photo"], required: true },
    text: { type: String, trim: true },
    photoKey: { type: String, trim: true },
  },
  { _id: false },
);

const orderItemSchema = new Schema<OrderItemDoc>(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    slug: { type: String, required: true },
    name: { type: localizedTextSchema, required: true },
    image: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    variant: {
      size: { type: String },
      material: { type: String },
      color: { type: String },
    },
    customization: { type: orderItemCustomizationSchema },
  },
  { _id: false },
);

const statusHistorySchema = new Schema<OrderStatusHistoryDoc>(
  {
    fromStatus: {
      type: String,
      enum: [
        "pending_payment",
        "payment_review",
        "confirmed",
        "preparing",
        "shipped",
        "delivered",
        "cancelled",
      ],
    },
    status: {
      type: String,
      enum: [
        "pending_payment",
        "payment_review",
        "confirmed",
        "preparing",
        "shipped",
        "delivered",
        "cancelled",
      ],
      required: true,
    },
    note: { type: String, trim: true },
    changedBy: { type: String, trim: true },
    changedByName: { type: String, trim: true },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const internalNoteSchema = new Schema<OrderInternalNoteDoc>(
  {
    text: { type: String, required: true, trim: true },
    authorId: { type: String, required: true, trim: true },
    authorName: { type: String, required: true, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true },
);

const trackingSchema = new Schema<OrderTrackingDoc>(
  {
    courier: { type: String, trim: true },
    trackingNumber: { type: String, trim: true },
    shippedAt: { type: Date },
  },
  { _id: false },
);

const receiptHistorySchema = new Schema<OrderReceiptHistoryDoc>(
  {
    key: { type: String, required: true, trim: true },
    uploadedAt: { type: Date, required: true },
    replacedAt: { type: Date, required: true },
    rejectionReason: { type: String, trim: true },
  },
  { _id: false },
);

const orderSchema = new Schema<OrderDoc>(
  {
    orderNumber: { type: String, required: true, unique: true, trim: true },
    customerId: { type: Schema.Types.ObjectId, ref: "Customer", index: true },
    customer: {
      name: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
      email: { type: String, trim: true, lowercase: true },
      address: { type: String, required: true, trim: true },
      governorate: { type: String, required: true, trim: true },
      governorateLabel: { type: localizedTextSchema },
    },
    items: { type: [orderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    shippingFee: { type: Number, required: true, min: 0 },
    discount: { type: Number, required: true, min: 0, default: 0 },
    total: { type: Number, required: true, min: 0 },
    paymentMethod: {
      type: String,
      enum: ["instapay", "vodafone_cash"],
      required: true,
    },
    receiptKey: { type: String, trim: true },
    receiptHistory: { type: [receiptHistorySchema], default: [] },
    paymentRejectionReason: { type: String, trim: true },
    couponCode: { type: String, trim: true, uppercase: true },
    idempotencyKey: { type: String, trim: true },
    stockRestored: { type: Boolean, default: false },
    status: {
      type: String,
      enum: [
        "pending_payment",
        "payment_review",
        "confirmed",
        "preparing",
        "shipped",
        "delivered",
        "cancelled",
      ],
      default: "pending_payment",
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
    internalNotes: { type: [internalNoteSchema], default: [] },
    tracking: { type: trackingSchema },
    version: { type: Number, default: 1, min: 1 },
    notes: { type: String, trim: true },
  },
  { timestamps: true },
);

orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: 1 });
orderSchema.index({ status: 1, updatedAt: 1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ "customer.phone": 1 });
orderSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });

export const OrderModel: Model<OrderDoc> =
  (mongoose.models.Order as Model<OrderDoc> | undefined) ||
  mongoose.model<OrderDoc>("Order", orderSchema);
