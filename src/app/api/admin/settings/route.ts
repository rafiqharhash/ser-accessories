import { AppError } from "@/server/errors";
import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/server/http/responses";
import {
  getAdminSettings,
  updateAdminSettings,
} from "@/server/modules/settings/admin-service";
import { requireAdminApi } from "@/server/auth/admin/guard";
import { settingsUpdateSchema } from "@/shared/schemas/admin-catalog";
import { logError } from "@/server/logger";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const auth = await requireAdminApi({ roles: ["owner"] });
  if (!auth.ok) return auth.response;

  try {
    const settings = await getAdminSettings();
    return jsonOk({ settings }, 200, NO_STORE);
  } catch (error) {
    logError("GET /api/admin/settings", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi({ roles: ["owner"] });
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid request body", 400, undefined, NO_STORE);
  }

  const parsed = settingsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid settings payload",
      400,
      parsed.error.flatten().fieldErrors,
      NO_STORE,
    );
  }

  try {
    const settings = await updateAdminSettings(parsed.data, auth.admin);
    return jsonOk({ settings }, 200, NO_STORE);
  } catch (error) {
    if (error instanceof AppError) {
      return jsonError(error.code, error.code, error.status, error.details, NO_STORE);
    }
    logError("PATCH /api/admin/settings", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
