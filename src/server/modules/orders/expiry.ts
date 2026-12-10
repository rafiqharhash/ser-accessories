import { AppError } from "@/server/errors";
import { connectDB } from "@/server/db/connection";
import { logError, logInfo } from "@/server/logger";
import { cancelOrderAndRestoreStock } from "./service";
import { OrderModel, type OrderDoc } from "@/server/db/models/Order";
import { RateLimitModel } from "@/server/db/models/RateLimit";
import { SettingsModel, type SettingsDoc } from "@/server/db/models/Settings";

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
  await connectDB();

  const settings = await SettingsModel.findOne({ singletonKey: "default" })
    .select({ staleOrderExpiryHours: 1 })
    .lean<Pick<SettingsDoc, "staleOrderExpiryHours"> | null>()
    .exec();

  const cutoffHours = Math.max(
    1,
    Math.min(720, settings?.staleOrderExpiryHours ?? DEFAULT_STALE_ORDER_EXPIRY_HOURS),
  );
  const cutoffDate = new Date(Date.now() - cutoffHours * 60 * 60 * 1000);
  const batchLimit = Math.max(1, Math.min(200, options?.limit ?? 50));

  const staleOrders = await OrderModel.find({
    status: "pending_payment",
    updatedAt: { $lte: cutoffDate },
  })
    .sort({ updatedAt: 1 })
    .limit(batchLimit)
    .select({ _id: 1, version: 1 })
    .lean<Array<Pick<OrderDoc, "_id" | "version">>>()
    .exec();

  let expired = 0;
  let failed = 0;

  for (const doc of staleOrders) {
    try {
      await cancelOrderAndRestoreStock({
        orderId: doc._id.toString(),
        expectedVersion: doc.version ?? 1,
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
        orderId: doc._id.toString(),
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
    await connectDB();

    await RateLimitModel.deleteOne({
      key: LAZY_EXPIRY_KEY,
      expiresAt: { $lte: new Date(now) },
    }).exec();

    try {
      await RateLimitModel.create({
        key: LAZY_EXPIRY_KEY,
        count: 1,
        expiresAt: new Date(now + LAZY_EXPIRY_INTERVAL_MS),
      });
    } catch (error) {
      // Another instance already ran within the last 10 minutes.
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: number }).code === 11000
      ) {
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
