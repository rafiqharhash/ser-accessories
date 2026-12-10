import { jsonError, jsonOk } from "@/server/http/responses";
import { listAdminShippingZones } from "@/server/modules/shipping/admin-service";
import { requireAdminApi } from "@/server/auth/admin/guard";
import { logError } from "@/server/logger";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const auth = await requireAdminApi({ roles: ["owner", "staff"] });
  if (!auth.ok) return auth.response;

  try {
    const zones = await listAdminShippingZones();
    return jsonOk({ zones }, 200, NO_STORE);
  } catch (error) {
    logError("GET /api/admin/shipping", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
