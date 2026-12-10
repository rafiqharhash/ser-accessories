import { jsonOk } from "@/server/http/responses";
import { clearAdminSessionCookie } from "@/server/auth/admin/session";

export async function POST() {
  await clearAdminSessionCookie();
  return jsonOk({ ok: true });
}
