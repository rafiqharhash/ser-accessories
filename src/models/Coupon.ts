import mongoose, { Schema, type Model, type Types } from "mongoose";

export type CouponType = "percent" | "fixed";

export interface CouponDoc {
  _id: Types.ObjectId;
  code: string;
  type: CouponType;
  value: number;
  minSubtotal?: number;
  expiresAt?: Date;
  usageLimit?: number;
  usedCount: number;
  active: boolean;
  version: number;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const couponSchema = new Schema<CouponDoc>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    type: { type: String, enum: ["percent", "fixed"], required: true },
    value: { type: Number, required: true, min: 0 },
    minSubtotal: { type: Number, min: 0 },
    expiresAt: { type: Date },
    usageLimit: { type: Number, min: 1 },
    usedCount: { type: Number, default: 0, min: 0 },
    active: { type: Boolean, default: true },
    version: { type: Number, default: 1, min: 1 },
    updatedBy: { type: String, trim: true },
  },
  { timestamps: true },
);

couponSchema.index({ active: 1 });

export const CouponModel: Model<CouponDoc> =
  (mongoose.models.Coupon as Model<CouponDoc> | undefined) ||
  mongoose.model<CouponDoc>("Coupon", couponSchema);
