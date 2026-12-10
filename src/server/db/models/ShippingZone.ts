import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { LocalizedText } from "@/shared/types/product";

export interface ShippingZoneDoc {
  _id: Types.ObjectId;
  governorate: LocalizedText;
  fee: number;
  active: boolean;
  version: number;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const localizedTextSchema = new Schema<LocalizedText>(
  {
    ar: { type: String, required: true, trim: true },
    en: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const shippingZoneSchema = new Schema<ShippingZoneDoc>(
  {
    governorate: { type: localizedTextSchema, required: true },
    fee: { type: Number, required: true, min: 0 },
    active: { type: Boolean, default: true },
    version: { type: Number, default: 1, min: 1 },
    updatedBy: { type: String, trim: true },
  },
  { timestamps: true },
);

shippingZoneSchema.index({ "governorate.en": 1 }, { unique: true });
shippingZoneSchema.index({ active: 1 });

export const ShippingZoneModel: Model<ShippingZoneDoc> =
  (mongoose.models.ShippingZone as Model<ShippingZoneDoc> | undefined) ||
  mongoose.model<ShippingZoneDoc>("ShippingZone", shippingZoneSchema);
