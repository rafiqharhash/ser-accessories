import mongoose, { Schema, type Model, type Types } from "mongoose";

export type AdminRole = "owner" | "staff";

export interface AdminUserDoc {
  _id: Types.ObjectId;
  email: string;
  passwordHash: string;
  name: string;
  role: AdminRole;
  active: boolean;
  mustChangePassword: boolean;
  passwordChangedAt?: Date;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

const adminUserSchema = new Schema<AdminUserDoc>(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    role: { type: String, enum: ["owner", "staff"], default: "staff" },
    active: { type: Boolean, default: true },
    mustChangePassword: { type: Boolean, default: false },
    passwordChangedAt: { type: Date },
    updatedBy: { type: String, trim: true },
  },
  { timestamps: true },
);

adminUserSchema.index({ active: 1 });

export const AdminUserModel: Model<AdminUserDoc> =
  (mongoose.models.AdminUser as Model<AdminUserDoc> | undefined) ||
  mongoose.model<AdminUserDoc>("AdminUser", adminUserSchema);
