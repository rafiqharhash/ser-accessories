import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/server/http/responses";
import { trackPublicOrder } from "@/server/modules/orders/service";
import { checkRateLimit, getClientIp } from "@/server/http/rate-limit";
import { trackOrderSchema } from "@/shared/schemas/checkout";
import { logError } from "@/server/logger";

const TRACK_LIMIT = 15;
const TRACK_WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);

  try {
    const limit = await checkRateLimit("orders-track", ip, TRACK_LIMIT, TRACK_WINDOW_MS);
    if (!limit.allowed) {
      return jsonError(
        "RATE_LIMITED",
        "Too many tracking attempts. Please try again later.",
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

    const parsed = trackOrderSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        "VALIDATION_ERROR",
        "Invalid order number or phone number",
        400,
        parsed.error.flatten().fieldErrors,
      );
    }

    const order = await trackPublicOrder(parsed.data.orderNumber, parsed.data.phone);

    // Do not reveal whether the order number exists when phone doesn't match.
    if (!order) {
      return jsonError("ORDER_NOT_FOUND", "Order not found", 404);
    }

    return jsonOk({ order });
  } catch (error) {
    logError("POST /api/orders/track", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500);
  }
}
