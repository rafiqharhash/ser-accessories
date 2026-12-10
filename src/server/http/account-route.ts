import type { NextRequest, NextResponse } from "next/server";
import type { z } from "zod";
import { AppError } from "@/server/errors";
import { logError } from "@/server/logger";
import { checkRateLimit, getClientIp } from "./rate-limit";
import { jsonError } from "./responses";

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Browsers always send Origin on cross-site POSTs. Rejecting a foreign Origin stops
 * other sites from submitting account forms on a visitor's behalf (CSRF).
 */
function isSameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

interface Limit {
  bucket: string;
  /** Defaults to the client IP. */
  key?: string;
  max: number;
  windowMs: number;
}

type Handler<S extends z.ZodType> = (
  input: z.output<S>,
  request: NextRequest,
) => Promise<NextResponse>;

/**
 * Shared plumbing for /api/account/*: same-origin check, IP rate limit, JSON parsing,
 * schema validation and consistent error answers. `extraLimits` run after parsing so
 * they can key on the submitted email.
 */
export function accountRoute<S extends z.ZodType>(
  name: string,
  schema: S,
  options: {
    ipLimit: Omit<Limit, "key">;
    extraLimits?: (input: z.output<S>) => Limit[];
  },
  handler: Handler<S>,
) {
  return async function POST(request: NextRequest): Promise<NextResponse> {
    if (!isSameOrigin(request)) {
      return jsonError(
        "FORBIDDEN_ORIGIN",
        "Cross-site request rejected",
        403,
        undefined,
        NO_STORE,
      );
    }

    try {
      const ip = getClientIp(request);
      const limits: Limit[] = [{ ...options.ipLimit, key: ip }];

      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return jsonError(
          "INVALID_JSON",
          "Invalid request body",
          400,
          undefined,
          NO_STORE,
        );
      }

      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        const fieldErrors = (parsed.error as z.ZodError).flatten().fieldErrors;
        return jsonError("VALIDATION_ERROR", "Invalid input", 400, fieldErrors, NO_STORE);
      }

      limits.push(...(options.extraLimits?.(parsed.data) ?? []));
      for (const limit of limits) {
        const result = await checkRateLimit(
          limit.bucket,
          limit.key ?? ip,
          limit.max,
          limit.windowMs,
        );
        if (!result.allowed) {
          return jsonError(
            "RATE_LIMITED",
            "Too many attempts. Try again later.",
            429,
            undefined,
            {
              ...NO_STORE,
              "Retry-After": String(result.retryAfterSeconds),
            },
          );
        }
      }

      const response = await handler(parsed.data, request);
      response.headers.set("Cache-Control", "no-store");
      return response;
    } catch (error) {
      if (error instanceof AppError) {
        return jsonError(error.code, error.code, error.status, error.details, NO_STORE);
      }
      logError(name, error);
      return jsonError(
        "INTERNAL_ERROR",
        "Internal server error",
        500,
        undefined,
        NO_STORE,
      );
    }
  };
}

export const MINUTE = 60 * 1000;
export const HOUR = 60 * MINUTE;
