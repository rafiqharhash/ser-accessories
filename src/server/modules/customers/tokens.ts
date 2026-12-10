import { createHash, randomBytes } from "node:crypto";
import { getDb } from "@/server/db/connection";
import { newId } from "@/server/db/ids";
import type { AuthTokenPurpose } from "@/server/db/models/AuthToken";

function hash(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

/**
 * Creates a fresh single use token and returns the raw value for the email link.
 * Older tokens for the same purpose are removed, so only the latest link works.
 */
export async function issueToken(
  customerId: string,
  purpose: AuthTokenPurpose,
  ttlMs: number,
): Promise<string> {
  const raw = randomBytes(32).toString("base64url");
  const db = getDb();
  await db.authToken.deleteMany({ where: { customerId, purpose } });
  await db.authToken.create({
    data: {
      id: newId(),
      customerId,
      purpose,
      tokenHash: hash(raw),
      expiresAt: new Date(Date.now() + ttlMs),
    },
  });
  return raw;
}

/** Atomically uses a token. Returns the customer id, or null if unknown, used or expired. */
export async function consumeToken(
  raw: string,
  purpose: AuthTokenPurpose,
): Promise<string | null> {
  const db = getDb();
  const tokenHash = hash(raw);
  const token = await db.authToken.findFirst({
    where: { tokenHash, purpose, expiresAt: { gt: new Date() } },
    select: { id: true, customerId: true },
  });
  if (!token) return null;

  // Only the request that actually deletes the row may use it.
  const deleted = await db.authToken.deleteMany({ where: { id: token.id } });
  return deleted.count === 1 ? token.customerId : null;
}
