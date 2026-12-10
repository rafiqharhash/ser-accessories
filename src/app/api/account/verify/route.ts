import { startCustomerSession } from "@/server/auth/customer/session";
import { accountRoute, HOUR } from "@/server/http/account-route";
import { jsonOk } from "@/server/http/responses";
import { verifyCustomerEmail } from "@/server/modules/customers/service";
import { verifyEmailSchema } from "@/shared/schemas/account";

/** POST (not GET) so link scanners in mail clients cannot use the token by previewing it. */
export const POST = accountRoute(
  "POST /api/account/verify",
  verifyEmailSchema,
  { ipLimit: { bucket: "account-verify-ip", max: 30, windowMs: HOUR } },
  async ({ token }) => {
    const customerId = await verifyCustomerEmail(token);
    await startCustomerSession(customerId);
    return jsonOk({ ok: true });
  },
);
