import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/lib/api";
import { requireAdminApi } from "@/lib/auth/admin-guard";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { createUploadPresignedPost } from "@/lib/s3";
import { presignRequestSchema } from "@/lib/schemas/upload";
import { logError } from "@/lib/logger";

const PRESIGN_LIMIT = 25;
const PRESIGN_WINDOW_MS = 10 * 60 * 1000;

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);

  try {
    const limit = await checkRateLimit(
      "upload-presign",
      ip,
      PRESIGN_LIMIT,
      PRESIGN_WINDOW_MS,
    );
    if (!limit.allowed) {
      return jsonError(
        "RATE_LIMITED",
        "Too many upload requests. Please try again shortly.",
        429,
        undefined,
        { "Retry-After": String(limit.retryAfterSeconds) },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("INVALID_JSON", "Invalid request body", 400);
    }

    const parsed = presignRequestSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        "VALIDATION_ERROR",
        "Invalid upload request",
        400,
        parsed.error.flatten().fieldErrors,
      );
    }

    if (
      parsed.data.purpose === "product-image" ||
      parsed.data.purpose === "banner-image"
    ) {
      const auth = await requireAdminApi();
      if (!auth.ok) return auth.response;
    }

    const data = await createUploadPresignedPost({
      purpose: parsed.data.purpose,
      contentType: parsed.data.contentType,
    });
    return jsonOk(data);
  } catch (error) {
    logError("POST /api/uploads/presign", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500);
  }
}
