import { AppError } from "@/server/errors";
import type { AuthenticatedAdmin } from "@/server/auth/admin/guard";
import { connectDB } from "@/server/db/connection";
import type { CouponInput, UpdateCouponInput } from "@/shared/schemas/admin-catalog";
import { CouponModel, type CouponDoc, type CouponType } from "@/server/db/models/Coupon";

export interface AdminCouponDTO {
  id: string;
  code: string;
  type: CouponType;
  value: number;
  minSubtotal?: number;
  expiresAt?: string;
  usageLimit?: number;
  usedCount: number;
  active: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

function serializeCoupon(doc: CouponDoc): AdminCouponDTO {
  return {
    id: doc._id.toString(),
    code: doc.code,
    type: doc.type,
    value: doc.value,
    ...(doc.minSubtotal !== undefined ? { minSubtotal: doc.minSubtotal } : {}),
    ...(doc.expiresAt ? { expiresAt: new Date(doc.expiresAt).toISOString() } : {}),
    ...(doc.usageLimit !== undefined ? { usageLimit: doc.usageLimit } : {}),
    usedCount: doc.usedCount,
    active: doc.active,
    version: doc.version ?? 1,
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}

export async function listAdminCoupons(): Promise<AdminCouponDTO[]> {
  await connectDB();
  const docs = await CouponModel.find({})
    .sort({ createdAt: -1 })
    .lean<CouponDoc[]>()
    .exec();

  return docs.map(serializeCoupon);
}

export async function createAdminCoupon(
  input: CouponInput,
  admin: AuthenticatedAdmin,
): Promise<AdminCouponDTO> {
  await connectDB();

  const exists = await CouponModel.exists({ code: input.code }).exec();
  if (exists) {
    throw new AppError("COUPON_CODE_EXISTS", 409);
  }

  const created = await CouponModel.create({
    code: input.code,
    type: input.type,
    value: input.value,
    ...(input.minSubtotal !== undefined && input.minSubtotal !== null
      ? { minSubtotal: input.minSubtotal }
      : {}),
    ...(input.expiresAt ? { expiresAt: new Date(input.expiresAt) } : {}),
    ...(input.usageLimit !== undefined && input.usageLimit !== null
      ? { usageLimit: input.usageLimit }
      : {}),
    usedCount: 0,
    active: input.active,
    version: 1,
    updatedBy: admin.id,
  });

  return serializeCoupon(created.toObject() as CouponDoc);
}

export async function updateAdminCoupon(
  id: string,
  input: UpdateCouponInput,
  admin: AuthenticatedAdmin,
): Promise<AdminCouponDTO> {
  await connectDB();

  const current = await CouponModel.findById(id).lean<CouponDoc | null>().exec();
  if (!current) {
    throw new AppError("COUPON_NOT_FOUND", 404);
  }

  if (input.code !== current.code) {
    const conflict = await CouponModel.exists({
      code: input.code,
      _id: { $ne: current._id },
    }).exec();
    if (conflict) {
      throw new AppError("COUPON_CODE_EXISTS", 409);
    }
  }

  const setFields: Record<string, unknown> = {
    code: input.code,
    type: input.type,
    value: input.value,
    active: input.active,
    updatedBy: admin.id,
  };
  const unsetFields: Record<string, 1> = {};

  if (input.minSubtotal !== undefined && input.minSubtotal !== null) {
    setFields.minSubtotal = input.minSubtotal;
  } else {
    unsetFields.minSubtotal = 1;
  }

  if (input.expiresAt) {
    setFields.expiresAt = new Date(input.expiresAt);
  } else {
    unsetFields.expiresAt = 1;
  }

  if (input.usageLimit !== undefined && input.usageLimit !== null) {
    setFields.usageLimit = input.usageLimit;
  } else {
    unsetFields.usageLimit = 1;
  }

  const updated = await CouponModel.findOneAndUpdate(
    {
      _id: id,
      $or: [
        { version: input.version },
        ...(input.version === 1 ? [{ version: { $exists: false } }] : []),
      ],
    },
    {
      $set: setFields,
      ...(Object.keys(unsetFields).length > 0 ? { $unset: unsetFields } : {}),
      $inc: { version: 1 },
    },
    { new: true },
  )
    .lean<CouponDoc | null>()
    .exec();

  if (!updated) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  return serializeCoupon(updated);
}

export async function deleteAdminCoupon(id: string): Promise<void> {
  await connectDB();

  const coupon = await CouponModel.findById(id).lean<CouponDoc | null>().exec();
  if (!coupon) {
    throw new AppError("COUPON_NOT_FOUND", 404);
  }

  if (coupon.usedCount > 0) {
    throw new AppError("COUPON_ALREADY_USED", 409);
  }

  await CouponModel.deleteOne({ _id: coupon._id }).exec();
}
