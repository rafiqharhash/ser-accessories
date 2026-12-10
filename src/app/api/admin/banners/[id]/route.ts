import { AppError } from "@/server/errors";
import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/server/http/responses";
import {
  deleteAdminBanner,
  updateAdminBanner,
} from "@/server/modules/banners/admin-service";
import { requireAdminApi } from "@/server/auth/admin/guard";
import { objectIdSchema, updateBannerSchema } from "@/shared/schemas/admin-catalog";
import { logError } from "@/server/logger";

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
    return jsonError("VALIDATION_ERROR", "Invalid banner ID", 400, undefined, NO_STORE);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid request body", 400, undefined, NO_STORE);
  }

  const parsed = updateBannerSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid banner payload",
      400,
      parsed.error.flatten().fieldErrors,
      NO_STORE,
    );
  }

  try {
    const banner = await updateAdminBanner(parsedId.data, parsed.data, auth.admin);
    return jsonOk({ banner }, 200, NO_STORE);
  } catch (error) {
    if (error instanceof AppError) {
      return jsonError(error.code, error.code, error.status, error.details, NO_STORE);
    }
    logError("PATCH /api/admin/banners/[id]", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi({ roles: ["owner", "staff"] });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) {
    return jsonError("VALIDATION_ERROR", "Invalid banner ID", 400, undefined, NO_STORE);
  }

  try {
    await deleteAdminBanner(parsedId.data);
    return jsonOk({ ok: true }, 200, NO_STORE);
  } catch (error) {
    if (error instanceof AppError) {
      return jsonError(error.code, error.code, error.status, error.details, NO_STORE);
    }
    logError("DELETE /api/admin/banners/[id]", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
