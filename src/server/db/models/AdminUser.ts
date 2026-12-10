import mongoose, { Schema, type Model, type Types } from "mongoose";

/** owner = full admin (can manage admins and settings); staff = day to day store work. */
export type AdminRole = "owner" | "staff";

export interface AdminUserDoc {
  _id: Types.ObjectId;
  /** Sign-in name, e.g. "admin". Lower case, unique. */
  username: string;
  /** Optional contact address; also accepted at sign in. */
  email?: string;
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
    username: { type: String, required: true, lowercase: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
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
// Partial unique indexes: they ignore documents without the field (email is optional, and
// admins created before usernames existed get one from `npm run seed`).
adminUserSchema.index(
  { username: 1 },
  { unique: true, partialFilterExpression: { username: { $type: "string" } } },
);
adminUserSchema.index(
  { email: 1 },
  { unique: true, partialFilterExpression: { email: { $type: "string" } } },
);

export const AdminUserModel: Model<AdminUserDoc> =
  (mongoose.models.AdminUser as Model<AdminUserDoc> | undefined) ||
  mongoose.model<AdminUserDoc>("AdminUser", adminUserSchema);
