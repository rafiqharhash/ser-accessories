import { createHmac, timingSafeEqual } from "node:crypto";
import { getOrderTokenSecret } from "@/server/config/env";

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
