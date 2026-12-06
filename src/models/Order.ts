import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { LocalizedText } from "@/types/product";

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
  status: OrderStatus;
  note?: string;
  changedBy?: string;
  changedAt: Date;
}

export interface OrderDoc {
  _id: Types.ObjectId;
  orderNumber: string;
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
  couponCode?: string;
  idempotencyKey?: string;
  stockRestored: boolean;
  status: OrderStatus;
  statusHistory: OrderStatusHistoryDoc[];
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
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const orderSchema = new Schema<OrderDoc>(
  {
    orderNumber: { type: String, required: true, unique: true, trim: true },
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
    notes: { type: String, trim: true },
  },
  { timestamps: true },
);

orderSchema.index({ status: 1, createdAt: -1 });
orderSchema.index({ "customer.phone": 1 });
orderSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });

export const OrderModel: Model<OrderDoc> =
  (mongoose.models.Order as Model<OrderDoc> | undefined) ||
  mongoose.model<OrderDoc>("Order", orderSchema);
