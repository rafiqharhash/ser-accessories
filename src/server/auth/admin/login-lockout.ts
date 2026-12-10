import { connectDB } from "@/server/db/connection";
import { RateLimitModel, type RateLimitDoc } from "@/server/db/models/RateLimit";

export { getClientIp } from "@/server/http/rate-limit";

const MAX_ATTEMPTS = 5;
const COOLDOWN_MS = 15 * 60 * 1000;
const KEY_PREFIX = "admin-login-lock:";

function lockKey(key: string): string {
  return `${KEY_PREFIX}${key}`;
}

export async function checkLoginRateLimit(key: string): Promise<{
  allowed: boolean;
  retryAfterSeconds: number;
}> {
  await connectDB();

  const now = Date.now();
  const record = await RateLimitModel.findOne({
    key: lockKey(key),
    expiresAt: { $gt: new Date(now) },
  })
    .lean<RateLimitDoc | null>()
    .exec();

  if (!record || record.count < MAX_ATTEMPTS) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((new Date(record.expiresAt).getTime() - now) / 1000),
  );
  return { allowed: false, retryAfterSeconds };
}

export async function recordFailedLogin(key: string): Promise<void> {
  await connectDB();

  const now = Date.now();
  const fullKey = lockKey(key);
  const nextExpiry = new Date(now + COOLDOWN_MS);

  // Clear expired record first so old failure counts do not carry past cooldown.
  await RateLimitModel.deleteOne({
    key: fullKey,
    expiresAt: { $lte: new Date(now) },
  }).exec();

  try {
    await RateLimitModel.findOneAndUpdate(
      { key: fullKey },
      {
        $inc: { count: 1 },
        $set: { expiresAt: nextExpiry },
      },
      { upsert: true, new: true },
    ).exec();
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      (error as { code?: number }).code === 11000
    ) {
      await RateLimitModel.updateOne(
        { key: fullKey },
        { $inc: { count: 1 }, $set: { expiresAt: nextExpiry } },
      ).exec();
      return;
    }
    throw error;
  }
}

export async function clearLoginRateLimit(key: string): Promise<void> {
  await connectDB();
  await RateLimitModel.deleteOne({ key: lockKey(key) }).exec();
}
