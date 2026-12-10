import { jsonError, jsonOk } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { logError } from "@/lib/logger";
import { expireStalePendingOrders } from "@/lib/orders/expiry";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST() {
  const auth = await requireAdminApi({ roles: ["owner"] });
  if (!auth.ok) return auth.response;

  try {
    const result = await expireStalePendingOrders({
      triggeredBy: auth.admin.id,
      triggeredByName: auth.admin.name,
    });
    return jsonOk(result, 200, NO_STORE);
  } catch (error) {
    logError("POST /api/admin/orders/expire", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
