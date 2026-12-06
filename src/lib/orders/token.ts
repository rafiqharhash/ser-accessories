import { createHmac, timingSafeEqual } from "node:crypto";

function getOrderTokenSecret(): string {
  const secret = process.env.ORDER_TOKEN_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new Error("ORDER_TOKEN_SECRET is not configured (minimum 16 characters).");
  }
  return secret;
}

export function signOrderToken(orderNumber: string): string {
  return createHmac("sha256", getOrderTokenSecret())
    .update(orderNumber.trim().toUpperCase())
    .digest("base64url");
}

export function verifyOrderToken(
  orderNumber: string,
  token: string | undefined,
): boolean {
  if (!token) return false;
  try {
    const expected = signOrderToken(orderNumber);
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(token.trim(), "utf8");
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
