import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api";
import { createOrder, OrderError } from "@/lib/orders/service";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createOrderSchema } from "@/lib/schemas/checkout";
import { logError } from "@/lib/logger";

const ORDER_LIMIT = 10;
const ORDER_WINDOW_MS = 15 * 60 * 1000;

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);

  try {
    const limit = await checkRateLimit("orders-create", ip, ORDER_LIMIT, ORDER_WINDOW_MS);
    if (!limit.allowed) {
      return jsonError(
        "RATE_LIMITED",
        "Too many orders submitted. Please wait and try again.",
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

    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        "VALIDATION_ERROR",
        "Invalid order submission",
        400,
        parsed.error.flatten().fieldErrors,
      );
    }

    // Honeypot check: bots filling the hidden `website` field are rejected cleanly.
    if (parsed.data.website && parsed.data.website.trim().length > 0) {
      return jsonError("SPAM_REJECTED", "Unable to process order", 400);
    }

    const result = await createOrder(parsed.data);
    return jsonOk(
      {
        orderNumber: result.orderNumber,
        token: result.token,
        order: result.order,
      },
      result.idempotent ? 200 : 201,
    );
  } catch (error) {
    if (error instanceof OrderError) {
      return jsonError(error.code, error.code, error.status, error.details);
    }
    logError("POST /api/orders", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500);
  }
}
