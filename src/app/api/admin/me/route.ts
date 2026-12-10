import { jsonOk } from "@/server/http/responses";
import { requireAdminApi } from "@/server/auth/admin/guard";

export async function GET() {
  const auth = await requireAdminApi({ allowPendingPasswordChange: true });
  if (!auth.ok) return auth.response;
  return jsonOk({ user: auth.admin });
}
