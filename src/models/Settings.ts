import mongoose, { Schema, type Model, type Types } from "mongoose";

export interface SettingsDoc {
  _id: Types.ObjectId;
  singletonKey: string;
  instapayHandle: string;
  vodafoneCashNumber: string;
  whatsappNumber: string;
  contactEmail: string;
  freeShippingThreshold?: number;
  createdAt: Date;
  updatedAt: Date;
}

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
  },
  { timestamps: true },
);

export const SettingsModel: Model<SettingsDoc> =
  (mongoose.models.Settings as Model<SettingsDoc> | undefined) ||
  mongoose.model<SettingsDoc>("Settings", settingsSchema);
