import { AppError } from "@/server/errors";
import { getDb } from "@/server/db/connection";
import { isUniqueViolation } from "@/server/db/errors";
import { SETTINGS_ID } from "@/server/db/models/Settings";
import { purgeExpiredRows } from "@/server/db/maintenance";
import { logError, logInfo } from "@/server/logger";
import { cancelOrderAndRestoreStock } from "./service";

export const DEFAULT_STALE_ORDER_EXPIRY_HOURS = 72;
const LAZY_EXPIRY_INTERVAL_MS = 10 * 60 * 1000;
const LAZY_EXPIRY_KEY = "lazy-job:expire-orders";

const globalForExpiry = globalThis as typeof globalThis & {
  _lastLazyExpiryRunAt?: number;
};

export interface ExpireOrdersResult {
  scanned: number;
  expired: number;
  failed: number;
  cutoffHours: number;
}

export async function expireStalePendingOrders(options?: {
  triggeredBy?: string;
  triggeredByName?: string;
  limit?: number;
}): Promise<ExpireOrdersResult> {
  const db = getDb();

  try {
    await purgeExpiredRows();
  } catch (error) {
    logError("purgeExpiredRows", error);
  }

  const settings = await db.settings.findUnique({
    where: { id: SETTINGS_ID },
    select: { staleOrderExpiryHours: true },
  });

  const cutoffHours = Math.max(
    1,
    Math.min(720, settings?.staleOrderExpiryHours ?? DEFAULT_STALE_ORDER_EXPIRY_HOURS),
  );
  const cutoffDate = new Date(Date.now() - cutoffHours * 60 * 60 * 1000);
  const batchLimit = Math.max(1, Math.min(200, options?.limit ?? 50));

  const staleOrders = await db.order.findMany({
    where: { status: "pending_payment", updatedAt: { lte: cutoffDate } },
    orderBy: { updatedAt: "asc" },
    take: batchLimit,
    select: { id: true, version: true },
  });

  let expired = 0;
  let failed = 0;

  for (const doc of staleOrders) {
    try {
      await cancelOrderAndRestoreStock({
        orderId: doc.id,
        expectedVersion: doc.version,
        fromStatus: "pending_payment",
        note: "payment not completed",
        changedBy: options?.triggeredBy ?? "system:expiry",
        changedByName: options?.triggeredByName ?? "System (Expiry)",
      });
      expired += 1;
    } catch (error) {
      if (error instanceof AppError && error.code === "VERSION_CONFLICT") {
        // Order transitioned concurrently; skip safely.
        continue;
      }
      failed += 1;
      logError("expireStalePendingOrders item", error, {
        orderId: doc.id,
      });
    }
  }

  if (expired > 0 || failed > 0) {
    logInfo("expireStalePendingOrders complete", {
      scanned: staleOrders.length,
      expired,
      failed,
      cutoffHours,
    });
  }

  return {
    scanned: staleOrders.length,
    expired,
    failed,
    cutoffHours,
  };
}

/**
 * Throttled lazy expiry runner invoked on admin dashboard visits (at most once
 * every 10 minutes across serverless instances). Never throws.
 */
export async function maybeRunLazyOrderExpiry(): Promise<void> {
  const now = Date.now();
  if (
    globalForExpiry._lastLazyExpiryRunAt &&
    now - globalForExpiry._lastLazyExpiryRunAt < LAZY_EXPIRY_INTERVAL_MS
  ) {
    return;
  }
  globalForExpiry._lastLazyExpiryRunAt = now;

  try {
    const db = getDb();

    await db.rateLimit.deleteMany({
      where: { key: LAZY_EXPIRY_KEY, expiresAt: { lte: new Date(now) } },
    });

    try {
      await db.rateLimit.create({
        data: {
          key: LAZY_EXPIRY_KEY,
          count: 1,
          expiresAt: new Date(now + LAZY_EXPIRY_INTERVAL_MS),
        },
      });
    } catch (error) {
      // Another instance already ran within the last 10 minutes.
      if (isUniqueViolation(error)) {
        return;
      }
      throw error;
    }

    await expireStalePendingOrders({
      triggeredBy: "system:lazy-expiry",
      triggeredByName: "System (Auto)",
      limit: 50,
    });
  } catch (error) {
    logError("maybeRunLazyOrderExpiry", error);
  }
}
