import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import {
  getAdminDashboardStats,
  getAwaitingReviewCount,
} from "@/lib/orders/admin-service";
import { maybeRunLazyOrderExpiry } from "@/lib/orders/expiry";
import { logError } from "@/lib/logger";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const badgeOnly = request.nextUrl.searchParams.get("badgeOnly") === "1";

  try {
    if (badgeOnly) {
      const awaitingReviewCount = await getAwaitingReviewCount();
      return jsonOk({ awaitingReviewCount }, 200, NO_STORE);
    }

    await maybeRunLazyOrderExpiry();
    const stats = await getAdminDashboardStats();
    return jsonOk(stats, 200, NO_STORE);
  } catch (error) {
    logError("GET /api/admin/stats/summary", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
