import mongoose, { Schema, type Model, type Types } from "mongoose";

export interface CustomerDoc {
  _id: Types.ObjectId;
  email: string;
  name: string;
  passwordHash: string;
  /** Preferred language for emails. */
  locale: "ar" | "en";
  /** Set once the customer clicks the link in the verification email. */
  emailVerifiedAt?: Date;
  /** Sessions issued before this moment are no longer accepted. */
  passwordChangedAt?: Date;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const customerSchema = new Schema<CustomerDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    passwordHash: { type: String, required: true },
    locale: { type: String, enum: ["ar", "en"], default: "ar" },
    emailVerifiedAt: { type: Date },
    passwordChangedAt: { type: Date },
    lastLoginAt: { type: Date },
  },
  { timestamps: true },
);

export const CustomerModel: Model<CustomerDoc> =
  (mongoose.models.Customer as Model<CustomerDoc> | undefined) ||
  mongoose.model<CustomerDoc>("Customer", customerSchema);
