import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api";
import { createStaffMember, listAdminTeam } from "@/lib/admin/team-service";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { OrderError } from "@/lib/orders/service";
import { createStaffSchema } from "@/lib/schemas/admin-5b";
import { logError } from "@/lib/logger";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET() {
  const auth = await requireAdminApi({ roles: ["owner"] });
  if (!auth.ok) return auth.response;

  try {
    const members = await listAdminTeam();
    return jsonOk({ members }, 200, NO_STORE);
  } catch (error) {
    logError("GET /api/admin/team", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi({ roles: ["owner"] });
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid request body", 400, undefined, NO_STORE);
  }

  const parsed = createStaffSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid staff payload",
      400,
      parsed.error.flatten().fieldErrors,
      NO_STORE,
    );
  }

  try {
    const member = await createStaffMember(parsed.data, auth.admin);
    return jsonOk({ member }, 201, NO_STORE);
  } catch (error) {
    if (error instanceof OrderError) {
      return jsonError(error.code, error.code, error.status, error.details, NO_STORE);
    }
    logError("POST /api/admin/team", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
