import bcrypt from "bcryptjs";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/server/http/responses";
import { signAdminToken } from "@/server/auth/admin/token";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  getClientIp,
  recordFailedLogin,
} from "@/server/auth/admin/login-lockout";
import { setAdminSessionCookie } from "@/server/auth/admin/session";
import { connectDB } from "@/server/db/connection";
import { logError } from "@/server/logger";
import { checkRateLimit } from "@/server/http/rate-limit";
import { AdminUserModel, type AdminUserDoc } from "@/server/db/models/AdminUser";

const IP_LOGIN_LIMIT = 20;
const IP_LOGIN_WINDOW_MS = 15 * 60 * 1000;

const loginSchema = z.object({
  /** Username (e.g. "admin") or the account's email address. */
  identifier: z.string().trim().toLowerCase().min(1).max(254),
  password: z.string().min(1).max(200),
});

// Pre-computed bcrypt hash so unknown accounts still perform constant-time work.
const DUMMY_BCRYPT_HASH = "$2b$12$CwTycUXWue0Thq9StjUM0uJ8uY5X5bE7n4wQ5c2m6H8mZ3iE9h5bK";

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);

  try {
    const ipLimit = await checkRateLimit(
      "admin-login-ip",
      ip,
      IP_LOGIN_LIMIT,
      IP_LOGIN_WINDOW_MS,
    );
    if (!ipLimit.allowed) {
      return jsonError(
        "RATE_LIMITED",
        "Too many login attempts. Please try again later.",
        429,
        undefined,
        { "Retry-After": String(ipLimit.retryAfterSeconds) },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError("INVALID_JSON", "Invalid request body", 400);
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(
        "VALIDATION_ERROR",
        "Invalid username or password format",
        400,
        parsed.error.flatten().fieldErrors,
      );
    }

    await connectDB();

    const { identifier } = parsed.data;
    const accountIpKey = `${identifier}:${ip}`;
    const lock = await checkLoginRateLimit(accountIpKey);
    if (!lock.allowed) {
      return jsonError(
        "RATE_LIMITED",
        "Too many login attempts. Please try again later.",
        429,
        undefined,
        { "Retry-After": String(lock.retryAfterSeconds) },
      );
    }

    const user = await AdminUserModel.findOne({
      active: true,
      ...(identifier.includes("@") ? { email: identifier } : { username: identifier }),
    })
      .lean<AdminUserDoc | null>()
      .exec();

    const passwordMatches = await bcrypt.compare(
      parsed.data.password,
      user ? user.passwordHash : DUMMY_BCRYPT_HASH,
    );

    if (!user || !passwordMatches) {
      await recordFailedLogin(accountIpKey);
      return jsonError("INVALID_CREDENTIALS", "Invalid username or password", 401);
    }

    await clearLoginRateLimit(accountIpKey);

    const session = {
      sub: user._id.toString(),
      username: user.username,
      name: user.name,
      role: user.role,
    };

    const token = await signAdminToken(session);
    await setAdminSessionCookie(token);

    return jsonOk({
      user: {
        id: session.sub,
        username: session.username,
        name: session.name,
        role: session.role,
        mustChangePassword: user.mustChangePassword === true,
      },
    });
  } catch (error) {
    logError("POST /api/admin/auth/login", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500);
  }
}
