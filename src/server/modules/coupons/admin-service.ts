import { AppError } from "@/server/errors";
import type { AuthenticatedAdmin } from "@/server/auth/admin/guard";
import { getDb } from "@/server/db/connection";
import { isUniqueViolation } from "@/server/db/errors";
import { newId } from "@/server/db/ids";
import type { CouponInput, UpdateCouponInput } from "@/shared/schemas/admin-catalog";
import { toCouponDoc, type CouponDoc, type CouponType } from "@/server/db/models/Coupon";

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
  const rows = await getDb().coupon.findMany({ orderBy: { createdAt: "desc" } });
  return rows.map((row) => serializeCoupon(toCouponDoc(row)));
}

export async function createAdminCoupon(
  input: CouponInput,
  admin: AuthenticatedAdmin,
): Promise<AdminCouponDTO> {
  const db = getDb();

  const exists = await db.coupon.findUnique({
    where: { code: input.code },
    select: { id: true },
  });
  if (exists) {
    throw new AppError("COUPON_CODE_EXISTS", 409);
  }

  try {
    const created = await db.coupon.create({
      data: {
        id: newId(),
        code: input.code,
        type: input.type,
        value: input.value,
        minSubtotal: input.minSubtotal ?? null,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        usageLimit: input.usageLimit ?? null,
        usedCount: 0,
        active: input.active,
        version: 1,
        updatedBy: admin.id,
      },
    });
    return serializeCoupon(toCouponDoc(created));
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError("COUPON_CODE_EXISTS", 409);
    throw error;
  }
}

export async function updateAdminCoupon(
  id: string,
  input: UpdateCouponInput,
  admin: AuthenticatedAdmin,
): Promise<AdminCouponDTO> {
  const db = getDb();

  const current = await db.coupon.findUnique({ where: { id } });
  if (!current) {
    throw new AppError("COUPON_NOT_FOUND", 404);
  }

  if (input.code !== current.code) {
    const conflict = await db.coupon.findFirst({
      where: { code: input.code, id: { not: current.id } },
      select: { id: true },
    });
    if (conflict) {
      throw new AppError("COUPON_CODE_EXISTS", 409);
    }
  }

  let result;
  try {
    result = await db.coupon.updateMany({
      where: { id, version: input.version },
      data: {
        code: input.code,
        type: input.type,
        value: input.value,
        active: input.active,
        updatedBy: admin.id,
        minSubtotal: input.minSubtotal ?? null,
        expiresAt: input.expiresAt ? new Date(input.expiresAt) : null,
        usageLimit: input.usageLimit ?? null,
        version: { increment: 1 },
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError("COUPON_CODE_EXISTS", 409);
    throw error;
  }

  if (result.count === 0) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  const updated = await db.coupon.findUnique({ where: { id } });
  if (!updated) {
    throw new AppError("COUPON_NOT_FOUND", 404);
  }
  return serializeCoupon(toCouponDoc(updated));
}

export async function deleteAdminCoupon(id: string): Promise<void> {
  const db = getDb();

  const coupon = await db.coupon.findUnique({ where: { id } });
  if (!coupon) {
    throw new AppError("COUPON_NOT_FOUND", 404);
  }

  if (coupon.usedCount > 0) {
    throw new AppError("COUPON_ALREADY_USED", 409);
  }

  // Only delete while still unused (an order may have used it in the meantime).
  const deleted = await db.coupon.deleteMany({ where: { id, usedCount: 0 } });
  if (deleted.count === 0) {
    throw new AppError("COUPON_ALREADY_USED", 409);
  }
}
