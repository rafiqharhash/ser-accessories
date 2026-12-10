import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api";
import { getCronSecret } from "@/lib/env";
import { logError } from "@/lib/logger";
import { expireStalePendingOrders } from "@/lib/orders/expiry";

const NO_STORE = { "Cache-Control": "no-store" };

function sha256(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

function extractCronHeader(request: NextRequest): string | undefined {
  const direct = request.headers.get("x-cron-secret")?.trim();
  if (direct) return direct;

  const auth = request.headers.get("authorization")?.trim();
  if (auth && /^Bearer\s+/i.test(auth)) {
    return auth.replace(/^Bearer\s+/i, "").trim();
  }
  return undefined;
}

export async function POST(request: NextRequest) {
  const expected = getCronSecret();
  if (!expected) {
    return jsonError(
      "CRON_NOT_CONFIGURED",
      "Cron endpoint is not configured",
      503,
      undefined,
      NO_STORE,
    );
  }

  const provided = extractCronHeader(request);
  if (!provided || !timingSafeEqual(sha256(provided), sha256(expected))) {
    return jsonError("UNAUTHORIZED", "Unauthorized", 401, undefined, NO_STORE);
  }

  try {
    const result = await expireStalePendingOrders({
      triggeredBy: "cron",
      triggeredByName: "Scheduled Cron",
    });
    return jsonOk(result, 200, NO_STORE);
  } catch (error) {
    logError("POST /api/cron/expire-orders", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
