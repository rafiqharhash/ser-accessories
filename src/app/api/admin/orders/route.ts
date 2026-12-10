import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { listAdminOrders } from "@/lib/orders/admin-service";
import { adminOrdersQuerySchema } from "@/lib/schemas/admin-orders";
import { logError } from "@/lib/logger";

const NO_STORE = { "Cache-Control": "no-store" };

function extractQueryObject(request: NextRequest): Record<string, string | string[]> {
  const result: Record<string, string | string[]> = {};
  for (const key of request.nextUrl.searchParams.keys()) {
    const all = request.nextUrl.searchParams.getAll(key);
    result[key] = all.length > 1 ? all : all[0];
  }
  return result;
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const parsed = adminOrdersQuerySchema.safeParse(extractQueryObject(request));
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid query parameters",
      400,
      parsed.error.flatten().fieldErrors,
      NO_STORE,
    );
  }

  try {
    const result = await listAdminOrders(parsed.data);
    return jsonOk(result, 200, NO_STORE);
  } catch (error) {
    logError("GET /api/admin/orders", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
