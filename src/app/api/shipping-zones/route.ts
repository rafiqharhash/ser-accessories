import { jsonError, jsonOk } from "@/server/http/responses";
import { getActiveShippingZones } from "@/server/modules/shipping/queries";
import { logError } from "@/server/logger";

export async function GET() {
  try {
    const zones = await getActiveShippingZones();
    return jsonOk(zones);
  } catch (error) {
    logError("GET /api/shipping-zones", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500);
  }
}
