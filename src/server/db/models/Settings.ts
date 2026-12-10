import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { LocalizedText } from "@/shared/types/product";

export interface SettingsDoc {
  _id: Types.ObjectId;
  singletonKey: string;
  instapayHandle: string;
  vodafoneCashNumber: string;
  whatsappNumber: string;
  contactEmail: string;
  freeShippingThreshold?: number;
  staleOrderExpiryHours?: number;
  storeName?: LocalizedText;
  announcementBar?: LocalizedText;
  version: number;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const optionalLocalizedTextSchema = new Schema<LocalizedText>(
  {
    ar: { type: String, default: "", trim: true },
    en: { type: String, default: "", trim: true },
  },
  { _id: false },
);

const settingsSchema = new Schema<SettingsDoc>(
  {
    singletonKey: {
      type: String,
      default: "default",
      unique: true,
      immutable: true,
    },
    instapayHandle: { type: String, required: true, trim: true },
    vodafoneCashNumber: { type: String, required: true, trim: true },
    whatsappNumber: { type: String, required: true, trim: true },
    contactEmail: { type: String, required: true, trim: true, lowercase: true },
    freeShippingThreshold: { type: Number, min: 0 },
    staleOrderExpiryHours: { type: Number, min: 1, max: 720, default: 72 },
    storeName: { type: optionalLocalizedTextSchema },
    announcementBar: { type: optionalLocalizedTextSchema },
    version: { type: Number, default: 1, min: 1 },
    updatedBy: { type: String, trim: true },
  },
  { timestamps: true },
);

export const SettingsModel: Model<SettingsDoc> =
  (mongoose.models.Settings as Model<SettingsDoc> | undefined) ||
  mongoose.model<SettingsDoc>("Settings", settingsSchema);
