import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api";
import {
  isTestDataResetAllowed,
  resetTestOrdersAndRestoreStock,
} from "@/lib/admin/settings-service";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { OrderError } from "@/lib/orders/service";
import { testDataResetSchema } from "@/lib/schemas/admin-5b";
import { logError } from "@/lib/logger";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi({ roles: ["owner"] });
  if (!auth.ok) return auth.response;

  if (!isTestDataResetAllowed()) {
    return jsonError(
      "TEST_RESET_DISABLED",
      "Test data reset is disabled",
      403,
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

  const parsed = testDataResetSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Confirmation text RESET is required",
      400,
      parsed.error.flatten().fieldErrors,
      NO_STORE,
    );
  }

  try {
    const result = await resetTestOrdersAndRestoreStock();
    return jsonOk(result, 200, NO_STORE);
  } catch (error) {
    if (error instanceof OrderError) {
      return jsonError(error.code, error.code, error.status, error.details, NO_STORE);
    }
    logError("POST /api/admin/test-data/reset", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
