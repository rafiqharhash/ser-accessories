import { SignJWT, jwtVerify } from "jose";
import { getAuthSecret } from "@/server/config/env";

export const CUSTOMER_COOKIE_NAME = "ser_customer_session";
export const CUSTOMER_SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
// A distinct audience means an admin token can never be replayed as a customer one (and vice versa).
const AUDIENCE = "ser:customer";

export interface CustomerSessionClaims {
  sub: string;
  issuedAt: number;
}

function secret(): Uint8Array {
  return new TextEncoder().encode(getAuthSecret());
}

export async function signCustomerToken(customerId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(customerId)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${CUSTOMER_SESSION_MAX_AGE}s`)
    .sign(secret());
}

export async function verifyCustomerToken(
  token: string | undefined,
): Promise<CustomerSessionClaims | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), {
      algorithms: ["HS256"],
      audience: AUDIENCE,
    });
    if (typeof payload.sub !== "string" || typeof payload.iat !== "number") return null;
    return { sub: payload.sub, issuedAt: payload.iat };
  } catch {
    return null;
  }
}
