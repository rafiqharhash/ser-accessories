import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/server/http/responses";
import { getProductBySlug } from "@/server/modules/catalog/queries";
import { logError } from "@/server/logger";

const paramsSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(120)
    .regex(/^[a-z0-9-]+$/i),
});

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const rawParams = await context.params;
  const parsed = paramsSchema.safeParse(rawParams);

  if (!parsed.success) {
    return jsonError(
      "VALIDATION_ERROR",
      "Invalid product slug",
      400,
      parsed.error.flatten().fieldErrors,
    );
  }

  try {
    const product = await getProductBySlug(parsed.data.slug);
    if (!product) {
      return jsonError("NOT_FOUND", "Product not found", 404);
    }
    return jsonOk(product);
  } catch (error) {
    logError("GET /api/products/[slug]", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500);
  }
}
