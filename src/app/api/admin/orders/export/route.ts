import { NextResponse, type NextRequest } from "next/server";
import { jsonError } from "@/server/http/responses";
import { requireAdminApi } from "@/server/auth/admin/guard";
import { exportAdminOrdersCsv } from "@/server/modules/orders/admin-service";
import { adminOrdersQuerySchema } from "@/shared/schemas/admin-orders";
import { logError } from "@/server/logger";

const NO_STORE = { "Cache-Control": "no-store" };

function extractQueryObject(request: NextRequest): Record<string, string | string[]> {
  const result: Record<string, string | string[]> = {};
  for (const key of request.nextUrl.searchParams.keys()) {
    const all = request.nextUrl.searchParams.getAll(key);
    result[key] = all.length > 1 ? all : all[0];
  }
  return result;
}

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi({ roles: ["owner", "staff"] });
  if (!auth.ok) return auth.response;

  const parsed = adminOrdersQuerySchema.safeParse(extractQueryObject(request));
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid export parameters",
      400,
      parsed.error.flatten().fieldErrors,
      NO_STORE,
    );
  }

  try {
    const csv = await exportAdminOrdersCsv(parsed.data);
    const today = new Date().toISOString().slice(0, 10);

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="ser-orders-${today}.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    logError("GET /api/admin/orders/export", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
