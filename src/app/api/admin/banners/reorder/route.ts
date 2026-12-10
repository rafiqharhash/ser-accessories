import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/server/http/responses";
import { reorderAdminBanners } from "@/server/modules/banners/admin-service";
import { requireAdminApi } from "@/server/auth/admin/guard";
import { reorderBannersSchema } from "@/shared/schemas/admin-catalog";
import { logError } from "@/server/logger";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi({ roles: ["owner", "staff"] });
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid request body", 400, undefined, NO_STORE);
  }

  const parsed = reorderBannersSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid reorder payload",
      400,
      parsed.error.flatten().fieldErrors,
      NO_STORE,
    );
  }

  try {
    const banners = await reorderAdminBanners(parsed.data.orderedIds, auth.admin);
    return jsonOk({ banners }, 200, NO_STORE);
  } catch (error) {
    logError("POST /api/admin/banners/reorder", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
