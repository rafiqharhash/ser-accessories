import type { NextRequest } from "next/server";
import { getDb } from "@/server/db/connection";
import { getTrustedProxyHops } from "@/server/config/env";
import { logWarn } from "@/server/logger";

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

/**
 * MySQL-backed fixed-window rate limiter. One row per bucket, key and window, incremented
 * atomically with `INSERT … ON DUPLICATE KEY UPDATE`. Expired windows are purged by the
 * order expiry job (see `purgeExpiredRows`).
 */
export async function checkRateLimit(
  bucket: string,
  key: string,
  maxRequests: number,
  windowMs: number,
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const db = getDb();

  const now = Date.now();
  const windowStart = Math.floor(now / windowMs) * windowMs;
  const resetAt = windowStart + windowMs;
  const compositeKey = `${bucket}:${key}:${windowStart}`;

  await db.$executeRaw`
    INSERT INTO rate_limits (\`key\`, \`count\`, expiresAt)
    VALUES (${compositeKey}, 1, ${new Date(resetAt)})
    ON DUPLICATE KEY UPDATE \`count\` = \`count\` + 1`;

  const row = await db.rateLimit.findUnique({
    where: { key: compositeKey },
    select: { count: true },
  });

  if (!row) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (row.count > maxRequests) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}
