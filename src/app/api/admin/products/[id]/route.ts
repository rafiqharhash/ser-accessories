import { AppError } from "@/server/errors";
import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/server/http/responses";
import {
  archiveOrDeleteAdminProduct,
  getAdminProductById,
  quickUpdateProductStock,
  updateAdminProduct,
} from "@/server/modules/catalog/admin-service";
import { requireAdminApi } from "@/server/auth/admin/guard";
import {
  objectIdSchema,
  quickStockSchema,
  updateProductSchema,
} from "@/shared/schemas/admin-catalog";
import { logError } from "@/server/logger";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi({ roles: ["owner", "staff"] });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) {
    return jsonError("VALIDATION_ERROR", "Invalid product ID", 400, undefined, NO_STORE);
  }

  try {
    const product = await getAdminProductById(parsedId.data);
    if (!product) {
      return jsonError(
        "PRODUCT_NOT_FOUND",
        "Product not found",
        404,
        undefined,
        NO_STORE,
      );
    }
    return jsonOk({ product }, 200, NO_STORE);
  } catch (error) {
    logError("GET /api/admin/products/[id]", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminApi({ roles: ["owner", "staff"] });
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const parsedId = objectIdSchema.safeParse(id);
  if (!parsedId.success) {
    return jsonError("VALIDATION_ERROR", "Invalid product ID", 400, undefined, NO_STORE);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid request body", 400, undefined, NO_STORE);
  }

  const isQuickStock =
    typeof body === "object" &&
    body !== null &&
    !("slug" in body) &&
    !("name" in body) &&
    "stock" in body;

  try {
    if (isQuickStock) {
      const parsedQuick = quickStockSchema.safeParse(body);
      if (!parsedQuick.success) {
        return jsonError(
          "VALIDATION_ERROR",
          "Invalid stock update",
          400,
          parsedQuick.error.flatten().fieldErrors,
          NO_STORE,
        );
      }
      const product = await quickUpdateProductStock(
        parsedId.data,
        parsedQuick.data.stock,
        parsedQuick.data.version,
        auth.admin,
      );
      return jsonOk({ product }, 200, NO_STORE);
    }

    const parsed = updateProductSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        "VALIDATION_ERROR",
        "Invalid product payload",
        400,
        parsed.error.flatten().fieldErrors,
        NO_STORE,
      );
    }

    const product = await updateAdminProduct(parsedId.data, parsed.data, auth.admin);
    return jsonOk({ product }, 200, NO_STORE);
  } catch (error) {
    if (error instanceof AppError) {
      return jsonError(error.code, error.code, error.status, error.details, NO_STORE);
    }
    logError("PATCH /api/admin/products/[id]", error);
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
    return jsonError("VALIDATION_ERROR", "Invalid product ID", 400, undefined, NO_STORE);
  }

  try {
    const result = await archiveOrDeleteAdminProduct(parsedId.data, auth.admin);
    return jsonOk(result, 200, NO_STORE);
  } catch (error) {
    if (error instanceof AppError) {
      return jsonError(error.code, error.code, error.status, error.details, NO_STORE);
    }
    logError("DELETE /api/admin/products/[id]", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
