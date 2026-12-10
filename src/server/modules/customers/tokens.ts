import { createHash, randomBytes } from "node:crypto";
import type { Types } from "mongoose";
import { AuthTokenModel, type AuthTokenPurpose } from "@/server/db/models/AuthToken";

function hash(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

/**
 * Creates a fresh single use token and returns the raw value for the email link.
 * Older tokens for the same purpose are removed, so only the latest link works.
 */
export async function issueToken(
  customerId: Types.ObjectId,
  purpose: AuthTokenPurpose,
  ttlMs: number,
): Promise<string> {
  const raw = randomBytes(32).toString("base64url");
  await AuthTokenModel.deleteMany({ customerId, purpose }).exec();
  await AuthTokenModel.create({
    customerId,
    purpose,
    tokenHash: hash(raw),
    expiresAt: new Date(Date.now() + ttlMs),
  });
  return raw;
}

/** Atomically uses a token. Returns the customer id, or null if unknown, used or expired. */
export async function consumeToken(
  raw: string,
  purpose: AuthTokenPurpose,
): Promise<Types.ObjectId | null> {
  const doc = await AuthTokenModel.findOneAndDelete({
    tokenHash: hash(raw),
    purpose,
    expiresAt: { $gt: new Date() },
  })
    .lean<{ customerId: Types.ObjectId } | null>()
    .exec();
  return doc?.customerId ?? null;
}
