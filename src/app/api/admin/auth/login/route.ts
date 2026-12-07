import bcrypt from "bcryptjs";
import type { NextRequest } from "next/server";
import { z } from "zod";
import { jsonError, jsonOk } from "@/lib/api";
import { signAdminToken } from "@/lib/auth/jwt";
import {
  checkLoginRateLimit,
  clearLoginRateLimit,
  getClientIp,
  recordFailedLogin,
} from "@/lib/auth/rate-limit";
import { setAdminSessionCookie } from "@/lib/auth/session";
import { connectDB } from "@/lib/db";
import { logError } from "@/lib/logger";
import { checkRateLimit } from "@/lib/rate-limit";
import { AdminUserModel, type AdminUserDoc } from "@/models/AdminUser";

const IP_LOGIN_LIMIT = 20;
const IP_LOGIN_WINDOW_MS = 15 * 60 * 1000;

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
});

// Pre-computed bcrypt hash so non-existent emails still perform constant-time work.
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
        "Invalid email or password format",
        400,
        parsed.error.flatten().fieldErrors,
      );
    }

    await connectDB();

    const email = parsed.data.email.toLowerCase();
    const accountIpKey = `${email}:${ip}`;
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

    const user = await AdminUserModel.findOne({ email, active: true })
      .lean<AdminUserDoc | null>()
      .exec();

    const passwordMatches = await bcrypt.compare(
      parsed.data.password,
      user ? user.passwordHash : DUMMY_BCRYPT_HASH,
    );

    if (!user || !passwordMatches) {
      await recordFailedLogin(accountIpKey);
      return jsonError("INVALID_CREDENTIALS", "Invalid email or password", 401);
    }

    await clearLoginRateLimit(accountIpKey);

    const session = {
      sub: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
    };

    const token = await signAdminToken(session);
    await setAdminSessionCookie(token);

    const mustChangePassword =
      user.mustChangePassword === true ||
      (user.role === "owner" &&
        user.mustChangePassword === undefined &&
        !user.passwordChangedAt);

    return jsonOk({
      user: {
        id: session.sub,
        email: session.email,
        name: session.name,
        role: session.role,
        mustChangePassword,
      },
    });
  } catch (error) {
    logError("POST /api/admin/auth/login", error);
    return jsonError("INTERNAL_ERROR", "Internal server error", 500);
  }
}
