import mongoose, { Schema, type Model, type Types } from "mongoose";
import {
  PRODUCT_CATEGORIES,
  type LocalizedText,
  type ProductCategory,
  type ProductVariantType,
} from "@/shared/types/product";

export interface ProductVariantValueDoc {
  key: string;
  label: LocalizedText;
  priceDelta?: number;
  stock?: number;
}

export interface ProductVariantGroupDoc {
  type: ProductVariantType;
  values: ProductVariantValueDoc[];
}

export interface ProductImageMetaDoc {
  url: string;
  key?: string;
  alt?: LocalizedText;
}

export interface ProductDoc {
  _id: Types.ObjectId;
  slug: string;
  category: ProductCategory;
  name: LocalizedText;
  description: LocalizedText;
  price: number;
  compareAtPrice?: number;
  images: string[];
  imageMeta?: ProductImageMetaDoc[];
  variants: ProductVariantGroupDoc[];
  stock: number;
  isCustomizable: boolean;
  customization: {
    allowText: boolean;
    allowPhoto: boolean;
    maxChars: number;
  };
  active: boolean;
  featured: boolean;
  sortOrder: number;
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

const variantValueSchema = new Schema<ProductVariantValueDoc>(
  {
    key: { type: String, required: true, trim: true },
    label: { type: localizedTextSchema, required: true },
    priceDelta: { type: Number },
    stock: { type: Number, min: 0 },
  },
  { _id: false },
);

const variantGroupSchema = new Schema<ProductVariantGroupDoc>(
  {
    // Nested `{ type: ... }` prevents Mongoose from treating `type` as a schema type key.
    type: {
      type: String,
      enum: ["size", "material", "color"],
      required: true,
    },
    values: { type: [variantValueSchema], default: [] },
  },
  { _id: false },
);

const imageMetaSchema = new Schema<ProductImageMetaDoc>(
  {
    url: { type: String, required: true, trim: true },
    key: { type: String, trim: true },
    alt: {
      type: new Schema<LocalizedText>(
        {
          ar: { type: String, default: "", trim: true },
          en: { type: String, default: "", trim: true },
        },
        { _id: false },
      ),
    },
  },
  { _id: false },
);

const productSchema = new Schema<ProductDoc>(
  {
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: { type: String, enum: PRODUCT_CATEGORIES, required: true },
    name: { type: localizedTextSchema, required: true },
    description: { type: localizedTextSchema, required: true },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, min: 0 },
    images: { type: [String], default: [] },
    imageMeta: { type: [imageMetaSchema], default: undefined },
    variants: { type: [variantGroupSchema], default: [] },
    stock: { type: Number, required: true, min: 0, default: 0 },
    isCustomizable: { type: Boolean, default: false },
    customization: {
      allowText: { type: Boolean, default: false },
      allowPhoto: { type: Boolean, default: false },
      maxChars: { type: Number, min: 0, default: 0 },
    },
    active: { type: Boolean, default: true },
    featured: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    version: { type: Number, default: 1, min: 1 },
    updatedBy: { type: String, trim: true },
  },
  { timestamps: true },
);

productSchema.index({ category: 1 });
productSchema.index({ active: 1 });
productSchema.index({ active: 1, category: 1, sortOrder: 1 });
productSchema.index({ active: 1, featured: 1, sortOrder: 1 });

export const ProductModel: Model<ProductDoc> =
  (mongoose.models.Product as Model<ProductDoc> | undefined) ||
  mongoose.model<ProductDoc>("Product", productSchema);
