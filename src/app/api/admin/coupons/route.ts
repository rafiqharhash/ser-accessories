import { AppError } from "@/server/errors";
import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/server/http/responses";
import {
  createAdminCoupon,
  listAdminCoupons,
} from "@/server/modules/coupons/admin-service";
import { requireAdminApi } from "@/server/auth/admin/guard";
import { couponInputSchema } from "@/shared/schemas/admin-catalog";
import { logError } from "@/server/logger";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const auth = await requireAdminApi({ roles: ["owner", "staff"] });
  if (!auth.ok) return auth.response;

  try {
    const coupons = await listAdminCoupons();
    return jsonOk({ coupons }, 200, NO_STORE);
  } catch (error) {
    logError("GET /api/admin/coupons", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi({ roles: ["owner", "staff"] });
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid request body", 400, undefined, NO_STORE);
  }

  const parsed = couponInputSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid coupon payload",
      400,
      parsed.error.flatten().fieldErrors,
      NO_STORE,
    );
  }

  try {
    const coupon = await createAdminCoupon(parsed.data, auth.admin);
    return jsonOk({ coupon }, 201, NO_STORE);
  } catch (error) {
    if (error instanceof AppError) {
      return jsonError(error.code, error.code, error.status, error.details, NO_STORE);
    }
    logError("POST /api/admin/coupons", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
