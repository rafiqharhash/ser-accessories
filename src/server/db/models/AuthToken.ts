import mongoose, { Schema, type Model, type Types } from "mongoose";

export type AuthTokenPurpose = "verify-email" | "reset-password";

/**
 * Single use tokens sent by email. Only a SHA-256 hash is stored, so a database
 * leak does not expose working links. MongoDB deletes them after `expiresAt`.
 */
export interface AuthTokenDoc {
  _id: Types.ObjectId;
  customerId: Types.ObjectId;
  purpose: AuthTokenPurpose;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
}

const authTokenSchema = new Schema<AuthTokenDoc>(
  {
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "Customer",
      required: true,
      index: true,
    },
    purpose: { type: String, enum: ["verify-email", "reset-password"], required: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

authTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const AuthTokenModel: Model<AuthTokenDoc> =
  (mongoose.models.AuthToken as Model<AuthTokenDoc> | undefined) ||
  mongoose.model<AuthTokenDoc>("AuthToken", authTokenSchema);
