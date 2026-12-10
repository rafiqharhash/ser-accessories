import { AppError } from "@/server/errors";
import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/server/http/responses";
import {
  createAdminProduct,
  listAdminProducts,
} from "@/server/modules/catalog/admin-service";
import { requireAdminApi } from "@/server/auth/admin/guard";
import {
  adminProductInputSchema,
  adminProductsQuerySchema,
} from "@/shared/schemas/admin-catalog";
import { logError } from "@/server/logger";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi({ roles: ["owner", "staff"] });
  if (!auth.ok) return auth.response;

  const raw = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = adminProductsQuerySchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid query parameters",
      400,
      parsed.error.flatten().fieldErrors,
      NO_STORE,
    );
  }

  try {
    const result = await listAdminProducts(parsed.data);
    return jsonOk(result, 200, NO_STORE);
  } catch (error) {
    logError("GET /api/admin/products", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi({ roles: ["owner", "staff"] });
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("INVALID_JSON", "Invalid request body", 400, undefined, NO_STORE);
  }

  const parsed = adminProductInputSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid product payload",
      400,
      parsed.error.flatten().fieldErrors,
      NO_STORE,
    );
  }

  try {
    const product = await createAdminProduct(parsed.data, auth.admin);
    return jsonOk({ product }, 201, NO_STORE);
  } catch (error) {
    if (error instanceof AppError) {
      return jsonError(error.code, error.code, error.status, error.details, NO_STORE);
    }
    logError("POST /api/admin/products", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500, undefined, NO_STORE);
  }
}
