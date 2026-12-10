import { getDb } from "./connection";

/**
 * MySQL has no TTL indexes (MongoDB used to delete these rows by itself).
 * Removes expired rate limit counters and email tokens; safe to call often.
 * Expired rows are already ignored by every query, so this only keeps the tables small.
 */
export async function purgeExpiredRows(now = new Date()): Promise<void> {
  const db = getDb();
  await db.rateLimit.deleteMany({ where: { expiresAt: { lte: now } } });
  await db.authToken.deleteMany({ where: { expiresAt: { lte: now } } });
}
