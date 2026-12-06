import mongoose, { Schema, type Model, type Types } from "mongoose";
import type { LocalizedText } from "@/types/product";

export interface BannerDoc {
  _id: Types.ObjectId;
  title: LocalizedText;
  subtitle: LocalizedText;
  image: string;
  link: string;
  active: boolean;
  sortOrder: number;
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

const bannerSchema = new Schema<BannerDoc>(
  {
    title: { type: localizedTextSchema, required: true },
    subtitle: { type: localizedTextSchema, required: true },
    image: { type: String, required: true, trim: true },
    link: { type: String, required: true, trim: true },
    active: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

bannerSchema.index({ active: 1, sortOrder: 1 });

export const BannerModel: Model<BannerDoc> =
  (mongoose.models.Banner as Model<BannerDoc> | undefined) ||
  mongoose.model<BannerDoc>("Banner", bannerSchema);
