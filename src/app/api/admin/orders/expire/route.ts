import { jsonError, jsonOk } from "@/server/http/responses";
import { requireAdminApi } from "@/server/auth/admin/guard";
import { logError } from "@/server/logger";
import { expireStalePendingOrders } from "@/server/modules/orders/expiry";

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
