import { AppError } from "@/server/errors";
import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/server/http/responses";
import { changeOwnPassword } from "@/server/modules/admins/service";
import { requireAdminApi } from "@/server/auth/admin/guard";
import { setAdminSessionCookie } from "@/server/auth/admin/session";
import { signAdminToken } from "@/server/auth/admin/token";
import { changePasswordSchema } from "@/shared/schemas/admin-catalog";
import { logError } from "@/server/logger";

const NO_STORE = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi({ allowPendingPasswordChange: true });
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid request body", 400, undefined, NO_STORE);
  }

  const parsed = changePasswordSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid password payload",
      400,
      parsed.error.flatten().fieldErrors,
      NO_STORE,
    );
  }

  try {
    await changeOwnPassword(parsed.data, auth.admin);
    // Changing the password ends older sessions, so hand this browser a fresh one.
    await setAdminSessionCookie(
      await signAdminToken({
        sub: auth.admin.id,
        username: auth.admin.username,
        name: auth.admin.name,
        role: auth.admin.role,
      }),
    );
    return jsonOk({ ok: true }, 200, NO_STORE);
  } catch (error) {
    if (error instanceof AppError) {
      return jsonError(error.code, error.code, error.status, error.details, NO_STORE);
    }
    logError("POST /api/admin/account/password", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
