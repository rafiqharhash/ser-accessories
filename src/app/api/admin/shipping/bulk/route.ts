import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/server/http/responses";
import { bulkUpdateShippingFee } from "@/server/modules/shipping/admin-service";
import { requireAdminApi } from "@/server/auth/admin/guard";
import { bulkShippingFeeSchema } from "@/shared/schemas/admin-catalog";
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

  const parsed = bulkShippingFeeSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid bulk fee payload",
      400,
      parsed.error.flatten().fieldErrors,
      NO_STORE,
    );
  }

  try {
    const zones = await bulkUpdateShippingFee({
      ids: parsed.data.ids,
      fee: parsed.data.fee,
      admin: auth.admin,
    });
    return jsonOk({ zones }, 200, NO_STORE);
  } catch (error) {
    logError("POST /api/admin/shipping/bulk", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
