import { jsonError, jsonOk } from "@/server/http/responses";
import { getPublicSettings } from "@/server/modules/settings/queries";
import { logError } from "@/server/logger";

export async function GET() {
  try {
    const settings = await getPublicSettings();
    if (!settings) {
      return jsonError("NOT_FOUND", "Store settings are not configured", 404);
    }
    return jsonOk(settings);
  } catch (error) {
    logError("GET /api/settings/public", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500);
  }
}
