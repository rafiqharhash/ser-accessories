import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/server/http/responses";
import { connectDB } from "@/server/db/connection";
import { evaluateCoupon } from "@/server/modules/coupons/evaluate";
import { checkRateLimit, getClientIp } from "@/server/http/rate-limit";
import { couponValidateSchema } from "@/shared/schemas/checkout";
import { logError } from "@/server/logger";

const COUPON_LIMIT = 20;
const COUPON_WINDOW_MS = 10 * 60 * 1000;

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);

  try {
    const limit = await checkRateLimit(
      "coupon-validate",
      ip,
      COUPON_LIMIT,
      COUPON_WINDOW_MS,
    );
    if (!limit.allowed) {
      return jsonError(
        "RATE_LIMITED",
        "Too many coupon checks. Please wait a moment.",
        429,
        undefined,
        { "Retry-After": String(limit.retryAfterSeconds) },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("INVALID_JSON", "Invalid request body", 400);
    }

    const parsed = couponValidateSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        "VALIDATION_ERROR",
        "Invalid coupon payload",
        400,
        parsed.error.flatten().fieldErrors,
      );
    }

    await connectDB();
    const result = await evaluateCoupon(parsed.data.code, parsed.data.subtotal);
    if (!result.ok) {
      return jsonError(result.code, "Coupon is not valid", 400, result.details);
    }

    return jsonOk({
      code: result.coupon.code,
      type: result.coupon.type,
      value: result.coupon.value,
      discount: result.discount,
    });
  } catch (error) {
    logError("POST /api/coupons/validate", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500);
  }
}
