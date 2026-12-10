import { jsonError, jsonOk } from "@/lib/api";
import { getActiveShippingZones } from "@/lib/data/shipping-zones";
import { logError } from "@/lib/logger";

export async function GET() {
  try {
    const zones = await getActiveShippingZones();
    return jsonOk(zones);
  } catch (error) {
    logError("GET /api/shipping-zones", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500);
  }
}
