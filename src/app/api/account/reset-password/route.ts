import { startCustomerSession } from "@/server/auth/customer/session";
import { accountRoute, HOUR } from "@/server/http/account-route";
import { jsonOk } from "@/server/http/responses";
import { resetCustomerPassword } from "@/server/modules/customers/service";
import { resetPasswordSchema } from "@/shared/schemas/account";

export const POST = accountRoute(
  "POST /api/account/reset-password",
  resetPasswordSchema,
  { ipLimit: { bucket: "account-reset-ip", max: 20, windowMs: HOUR } },
  async (input) => {
    const customerId = await resetCustomerPassword(input);
    await startCustomerSession(customerId);
    return jsonOk({ ok: true });
  },
);
