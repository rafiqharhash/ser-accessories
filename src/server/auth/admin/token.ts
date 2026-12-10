import { SignJWT, jwtVerify } from "jose";
import { getAuthSecret } from "@/server/config/env";
import type { AdminRole } from "@/server/db/models/AdminUser";

export type { AdminRole };

export const ADMIN_COOKIE_NAME = "ser_admin_session";
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days in seconds
const AUDIENCE = "ser:admin";

export interface AdminSession {
  sub: string;
  username: string;
  name: string;
  role: AdminRole;
  /** Seconds since epoch; sessions issued before a password change are rejected. */
  issuedAt: number;
}

function getSecretBytes(): Uint8Array {
  return new TextEncoder().encode(getAuthSecret());
}

export async function signAdminToken(
  session: Omit<AdminSession, "issuedAt">,
): Promise<string> {
  return new SignJWT({
    username: session.username,
    name: session.name,
    role: session.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(session.sub)
    .setAudience(AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(`${ADMIN_SESSION_MAX_AGE}s`)
    .sign(getSecretBytes());
}

export async function verifyAdminToken(
  token: string | undefined,
): Promise<AdminSession | null> {
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecretBytes(), {
      algorithms: ["HS256"],
      audience: AUDIENCE,
    });

    if (
      typeof payload.sub !== "string" ||
      typeof payload.username !== "string" ||
      typeof payload.name !== "string" ||
      typeof payload.iat !== "number" ||
      (payload.role !== "owner" && payload.role !== "staff")
    ) {
      return null;
    }

    return {
      sub: payload.sub,
      username: payload.username,
      name: payload.name,
      role: payload.role,
      issuedAt: payload.iat,
    };
  } catch {
    return null;
  }
}
