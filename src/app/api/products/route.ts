import { PRODUCT_CATEGORIES } from "@/shared/types/product";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/server/http/responses";
import { listProducts } from "@/server/modules/catalog/queries";
import { logError } from "@/server/logger";

const querySchema = z
  .object({
    category: z.enum(PRODUCT_CATEGORIES).optional(),
    search: z.string().trim().max(100).optional(),
    minPrice: z.coerce.number().min(0).optional(),
    maxPrice: z.coerce.number().min(0).optional(),
    inStock: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    featured: z
      .enum(["true", "false"])
      .transform((value) => value === "true")
      .optional(),
    sort: z.enum(["newest", "priceAsc", "priceDesc"]).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  })
  .refine(
    (data) =>
      data.minPrice === undefined ||
      data.maxPrice === undefined ||
      data.minPrice <= data.maxPrice,
    { message: "minPrice cannot exceed maxPrice", path: ["minPrice"] },
  );

export async function GET(request: NextRequest) {
  const raw = Object.fromEntries(request.nextUrl.searchParams.entries());
  const parsed = querySchema.safeParse(raw);

  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid query parameters",
      400,
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const { inStock, ...rest } = parsed.data;
    const products = await listProducts({
      ...rest,
      ...(inStock !== undefined ? { inStockOnly: inStock } : {}),
    });
    return jsonOk(products);
  } catch (error) {
    logError("GET /api/products", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500);
  }
}
