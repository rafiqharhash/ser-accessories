import { jsonError, jsonOk } from "@/lib/api";
import { getActiveShippingZones } from "@/lib/data/shipping-zones";

export async function GET() {
  try {
    const zones = await getActiveShippingZones();
    return jsonOk(zones);
  } catch (error) {
    console.error("GET /api/shipping-zones failed:", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500);
  }
}
