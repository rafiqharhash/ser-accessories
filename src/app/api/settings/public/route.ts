import { jsonError, jsonOk } from "@/lib/api";
import { getPublicSettings } from "@/lib/data/settings";

export async function GET() {
  try {
    const settings = await getPublicSettings();
    if (!settings) {
      return jsonError("NOT_FOUND", "Store settings are not configured", 404);
    }
    return jsonOk(settings);
  } catch (error) {
    console.error("GET /api/settings/public failed:", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500);
  }
}
