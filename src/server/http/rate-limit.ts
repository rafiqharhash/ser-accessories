import type { NextRequest } from "next/server";
import { connectDB } from "@/server/db/connection";
import { getTrustedProxyHops } from "@/server/config/env";
import { logWarn } from "@/server/logger";
import { RateLimitModel, type RateLimitDoc } from "@/server/db/models/RateLimit";

const globalForRateLimit = globalThis as typeof globalThis & {
  _loggedXffWarning?: boolean;
};

function sanitizeIp(raw: string): string {
  return raw.replace(/[^0-9a-fA-F:.]/g, "").slice(0, 64);
}

/**
 * Extracts the client IP safely from the right side of `x-forwarded-for`,
 * stepping `TRUSTED_PROXY_HOPS` positions from the end (the entry appended
 * by our own proxy/CDN). Never trusts client-spoofed left-most entries in
 * production, and NEVER uses the IP for anything beyond rate limiting.
 */
export function getClientIp(request: NextRequest): string {
  const hops = getTrustedProxyHops();
  const isProd = process.env.NODE_ENV === "production";
  const forwarded = request.headers.get("x-forwarded-for");

  const entries = forwarded
    ? forwarded
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean)
    : [];

  if (entries.length >= hops) {
    const trustedEntry = entries[entries.length - hops];
    const cleaned = trustedEntry ? sanitizeIp(trustedEntry) : "";
    if (cleaned) return cleaned;
  }

  if (!isProd) {
    const devFallback = entries[0] ? sanitizeIp(entries[0]) : "";
    return devFallback || "127.0.0.1";
  }

  if (!globalForRateLimit._loggedXffWarning) {
    globalForRateLimit._loggedXffWarning = true;
    logWarn("getClientIp", {
      reason: "missing_or_short_xff",
      hopCount: entries.length,
      trustedProxyHops: hops,
    });
  }

  return "unknown";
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
