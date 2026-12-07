import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api";
import { updateAdminShippingZone } from "@/lib/admin/shipping-service";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { OrderError } from "@/lib/orders/service";
import { objectIdSchema, updateShippingZoneSchema } from "@/lib/schemas/admin-5b";
import { logError } from "@/lib/logger";

const NO_STORE = { "Cache-Control": "no-store" };

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi({ roles: ["owner", "staff"] });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid shipping zone ID",
      400,
      undefined,
      NO_STORE,
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid request body", 400, undefined, NO_STORE);
  }

  const parsed = updateShippingZoneSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid shipping zone payload",
      400,
      parsed.error.flatten().fieldErrors,
      NO_STORE,
    );
  }

  try {
    const zone = await updateAdminShippingZone({
      id: parsedId.data,
      fee: parsed.data.fee,
      active: parsed.data.active,
      version: parsed.data.version,
      admin: auth.admin,
    });
    return jsonOk({ zone }, 200, NO_STORE);
  } catch (error) {
    if (error instanceof OrderError) {
      return jsonError(error.code, error.code, error.status, error.details, NO_STORE);
    }
    logError("PATCH /api/admin/shipping/[id]", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
