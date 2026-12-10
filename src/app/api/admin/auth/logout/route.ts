import { jsonOk } from "@/lib/api";
import { clearAdminSessionCookie } from "@/lib/auth/session";

export async function POST() {
  await clearAdminSessionCookie();
  return jsonOk({ ok: true });
}
