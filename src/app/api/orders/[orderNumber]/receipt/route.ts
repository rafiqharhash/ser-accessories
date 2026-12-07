import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api";
import { logError } from "@/lib/logger";
import { OrderError, reuploadOrderReceipt } from "@/lib/orders/service";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { reuploadReceiptSchema } from "@/lib/schemas/checkout";

const NO_STORE = { "Cache-Control": "no-store" };
const REUPLOAD_LIMIT = 10;
const REUPLOAD_WINDOW_MS = 15 * 60 * 1000;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ orderNumber: string }> },
) {
  const ip = getClientIp(request);

  try {
    const limit = await checkRateLimit(
      "orders-receipt-reupload",
      ip,
      REUPLOAD_LIMIT,
      REUPLOAD_WINDOW_MS,
    );
    if (!limit.allowed) {
      return jsonError(
        "RATE_LIMITED",
        "Too many receipt upload attempts. Please try again shortly.",
        429,
        undefined,
        {
          ...NO_STORE,
          "Retry-After": String(limit.retryAfterSeconds),
        },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("INVALID_JSON", "Invalid request body", 400, undefined, NO_STORE);
    }

    const parsed = reuploadReceiptSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        "VALIDATION_ERROR",
        "Invalid receipt submission",
        400,
        parsed.error.flatten().fieldErrors,
        NO_STORE,
      );
    }

    const { orderNumber } = await context.params;
    const order = await reuploadOrderReceipt({
      orderNumber,
      receiptKey: parsed.data.receiptKey,
      token: parsed.data.token,
      phone: parsed.data.phone,
    });

    return jsonOk({ order }, 200, NO_STORE);
  } catch (error) {
    if (error instanceof OrderError) {
      return jsonError(error.code, error.code, error.status, error.details, NO_STORE);
    }
    logError("POST /api/orders/[orderNumber]/receipt", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
