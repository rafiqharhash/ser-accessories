import type { ClientSession } from "mongoose";
import { CouponModel, type CouponDoc } from "@/server/db/models/Coupon";

export type CouponFailureCode =
  | "COUPON_NOT_FOUND"
  | "COUPON_INACTIVE"
  | "COUPON_EXPIRED"
  | "COUPON_USAGE_LIMIT"
  | "COUPON_MIN_SUBTOTAL";

export type CouponEvaluationResult =
  | {
      ok: true;
      coupon: CouponDoc;
      discount: number;
    }
  | {
      ok: false;
      code: CouponFailureCode;
      details?: Record<string, unknown>;
    };

export async function evaluateCoupon(
  rawCode: string,
  subtotal: number,
  session?: ClientSession,
): Promise<CouponEvaluationResult> {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { ok: false, code: "COUPON_NOT_FOUND" };
  }

  const query = CouponModel.findOne({ code });
  if (session) query.session(session);
  const coupon = await query.lean<CouponDoc | null>().exec();

  if (!coupon) {
    return { ok: false, code: "COUPON_NOT_FOUND" };
  }
  if (!coupon.active) {
    return { ok: false, code: "COUPON_INACTIVE" };
  }
  if (coupon.expiresAt && new Date(coupon.expiresAt).getTime() <= Date.now()) {
    return { ok: false, code: "COUPON_EXPIRED" };
  }
  if (coupon.usageLimit !== undefined && coupon.usedCount >= coupon.usageLimit) {
    return { ok: false, code: "COUPON_USAGE_LIMIT" };
  }
  if (coupon.minSubtotal !== undefined && subtotal < coupon.minSubtotal) {
    return {
      ok: false,
      code: "COUPON_MIN_SUBTOTAL",
      details: { minSubtotal: coupon.minSubtotal },
    };
  }

  const rawDiscount =
    coupon.type === "percent" ? (subtotal * coupon.value) / 100 : coupon.value;
  const discount = Math.min(subtotal, Math.max(0, Math.round(rawDiscount)));

  return { ok: true, coupon, discount };
}
