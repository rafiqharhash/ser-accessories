import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/server/http/responses";
import { getCronSecret } from "@/server/config/env";
import { logError } from "@/server/logger";
import { expireStalePendingOrders } from "@/server/modules/orders/expiry";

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

/** Vercel Cron calls GET with `Authorization: Bearer <CRON_SECRET>` (see vercel.json). */
export async function GET(request: NextRequest) {
  return runExpiry(request);
}

/** External schedulers can POST with `x-cron-secret` or `Authorization: Bearer`. */
export async function POST(request: NextRequest) {
  return runExpiry(request);
}

async function runExpiry(request: NextRequest) {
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
    logError("/api/cron/expire-orders", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
