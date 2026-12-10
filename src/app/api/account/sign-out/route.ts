import { endCustomerSession } from "@/server/auth/customer/session";
import { jsonOk } from "@/server/http/responses";

export async function POST() {
  await endCustomerSession();
  return jsonOk({ ok: true }, 200, { "Cache-Control": "no-store" });
}
