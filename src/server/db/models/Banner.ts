import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { LocalizedText } from "@/shared/types/product";

export interface BannerDoc {
  _id: Types.ObjectId;
  title: LocalizedText;
  subtitle: LocalizedText;
  image: string;
  imageKey?: string;
  link: string;
  active: boolean;
  sortOrder: number;
  version: number;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const localizedTextSchema = new Schema<LocalizedText>(
  {
    ar: { type: String, default: "", trim: true },
    en: { type: String, default: "", trim: true },
  },
  { _id: false },
);

const bannerSchema = new Schema<BannerDoc>(
  {
    title: { type: localizedTextSchema, required: true },
    subtitle: { type: localizedTextSchema, default: () => ({ ar: "", en: "" }) },
    image: { type: String, required: true, trim: true },
    imageKey: { type: String, trim: true },
    link: { type: String, default: "", trim: true },
    active: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
    version: { type: Number, default: 1, min: 1 },
    updatedBy: { type: String, trim: true },
  },
  { timestamps: true },
);

bannerSchema.index({ active: 1, sortOrder: 1 });

export const BannerModel: Model<BannerDoc> =
  (mongoose.models.Banner as Model<BannerDoc> | undefined) ||
  mongoose.model<BannerDoc>("Banner", bannerSchema);
