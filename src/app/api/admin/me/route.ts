import { jsonError, jsonOk } from "@/lib/api";
import { getAdminSession } from "@/lib/auth/session";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return jsonError("UNAUTHORIZED", "Authentication required", 401);
  }
  return jsonOk({ user: session });
}
