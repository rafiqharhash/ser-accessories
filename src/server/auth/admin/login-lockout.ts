import { getDb } from "@/server/db/connection";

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
  const now = Date.now();
  const record = await getDb().rateLimit.findFirst({
    where: { key: lockKey(key), expiresAt: { gt: new Date(now) } },
  });

  if (!record || record.count < MAX_ATTEMPTS) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  const retryAfterSeconds = Math.max(
    1,
    Math.ceil((record.expiresAt.getTime() - now) / 1000),
  );
  return { allowed: false, retryAfterSeconds };
}

export async function recordFailedLogin(key: string): Promise<void> {
  const db = getDb();
  const now = Date.now();
  const fullKey = lockKey(key);
  const nextExpiry = new Date(now + COOLDOWN_MS);

  // Clear an expired record first so old failure counts do not carry past the cooldown.
  await db.rateLimit.deleteMany({
    where: { key: fullKey, expiresAt: { lte: new Date(now) } },
  });

  // Atomic insert-or-increment; each failure pushes the cooldown out again.
  await db.$executeRaw`
    INSERT INTO rate_limits (\`key\`, \`count\`, expiresAt)
    VALUES (${fullKey}, 1, ${nextExpiry})
    ON DUPLICATE KEY UPDATE \`count\` = \`count\` + 1, expiresAt = ${nextExpiry}`;
}

export async function clearLoginRateLimit(key: string): Promise<void> {
  await getDb().rateLimit.deleteMany({ where: { key: lockKey(key) } });
}
