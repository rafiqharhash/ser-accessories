import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/server/http/responses";
import { requireAdminApi } from "@/server/auth/admin/guard";
import { getAdminOrderDetail } from "@/server/modules/orders/admin-service";
import { objectIdSchema } from "@/shared/schemas/admin-orders";
import { logError } from "@/server/logger";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) {
    return jsonError("VALIDATION_ERROR", "Invalid order ID", 400, undefined, NO_STORE);
  }

  try {
    const order = await getAdminOrderDetail(parsedId.data, auth.admin.role);
    if (!order) {
      return jsonError("ORDER_NOT_FOUND", "Order not found", 404, undefined, NO_STORE);
    }

    return jsonOk({ order }, 200, NO_STORE);
  } catch (error) {
    logError("GET /api/admin/orders/[id]", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
