import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { transitionAdminOrderStatus } from "@/lib/orders/admin-service";
import { OrderError } from "@/lib/orders/service";
import { objectIdSchema, statusTransitionSchema } from "@/lib/schemas/admin-orders";
import { logError } from "@/lib/logger";

const NO_STORE = { "Cache-Control": "no-store" };

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) {
    return jsonError("VALIDATION_ERROR", "Invalid order ID", 400, undefined, NO_STORE);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid request body", 400, undefined, NO_STORE);
  }

  const parsed = statusTransitionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid status transition payload",
      400,
      parsed.error.flatten().fieldErrors,
      NO_STORE,
    );
  }

  try {
    const order = await transitionAdminOrderStatus({
      orderId: parsedId.data,
      toStatus: parsed.data.toStatus,
      version: parsed.data.version,
      reason: parsed.data.reason,
      courier: parsed.data.courier,
      trackingNumber: parsed.data.trackingNumber,
      admin: auth.admin,
    });

    return jsonOk({ order }, 200, NO_STORE);
  } catch (error) {
    if (error instanceof OrderError) {
      return jsonError(error.code, error.code, error.status, error.details, NO_STORE);
    }
    logError("PATCH /api/admin/orders/[id]/status", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
