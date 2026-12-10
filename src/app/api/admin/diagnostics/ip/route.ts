import type { NextRequest } from "next/server";
import { jsonError, jsonOk } from "@/server/http/responses";
import { requireAdminApi } from "@/server/auth/admin/guard";
import { getTrustedProxyHops, isDiagnosticsEnabled } from "@/server/config/env";
import { getClientIp } from "@/server/http/rate-limit";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi({ roles: ["owner"] });
  if (!auth.ok) return auth.response;

  if (!isDiagnosticsEnabled()) {
    return jsonError("NOT_FOUND", "Not found", 404, undefined, NO_STORE);
  }

  return jsonOk(
    {
      xForwardedFor: request.headers.get("x-forwarded-for"),
      computedIp: getClientIp(request),
      trustedProxyHops: getTrustedProxyHops(),
    },
    200,
    NO_STORE,
  );
}
