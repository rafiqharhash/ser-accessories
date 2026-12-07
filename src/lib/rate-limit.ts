import type { NextRequest } from "next/server";
import { connectDB } from "@/lib/db";
import { RateLimitModel, type RateLimitDoc } from "@/models/RateLimit";

function sanitizeIp(raw: string): string {
  return raw.replace(/[^0-9a-fA-F:.]/g, "").slice(0, 64);
}

/**
 * Extracts the first hop from `x-forwarded-for` (or `x-real-ip` fallback).
 * Safe behind trusted reverse proxies/CDNs (e.g. CloudFront/Amplify); NEVER
 * trust this value for anything other than rate limiting.
 */
export function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const firstHop = forwarded.split(",")[0]?.trim();
    const cleaned = firstHop ? sanitizeIp(firstHop) : "";
    if (cleaned) return cleaned;
  }

  const realIp = request.headers.get("x-real-ip")?.trim();
  const cleanedReal = realIp ? sanitizeIp(realIp) : "";
  return cleanedReal || "unknown";
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: number }).code === 11000
  );
}

/**
 * MongoDB-backed fixed-window rate limiter using atomic `$inc` + TTL cleanup.
 */
export async function checkRateLimit(
  bucket: string,
  key: string,
  maxRequests: number,
  windowMs: number,
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  await connectDB();

  const now = Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const resetAt = windowStart + windowMs;
  const compositeKey = `${bucket}:${key}:${windowStart}`;

  let doc: RateLimitDoc | null = null;
  try {
    doc = await RateLimitModel.findOneAndUpdate(
      { key: compositeKey },
      {
        $inc: { count: 1 },
        $setOnInsert: { expiresAt: new Date(resetAt) },
      },
      { upsert: true, new: true },
    )
      .lean<RateLimitDoc | null>()
      .exec();
  } catch (error) {
    // Handle concurrent first-hit upsert race on the unique key cleanly.
    if (isDuplicateKeyError(error)) {
      doc = await RateLimitModel.findOneAndUpdate(
        { key: compositeKey },
        { $inc: { count: 1 } },
        { new: true },
      )
        .lean<RateLimitDoc | null>()
        .exec();
    } else {
      throw error;
    }
  }

  if (!doc) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (doc.count > maxRequests) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}
