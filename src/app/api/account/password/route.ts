import { getCurrentCustomer, startCustomerSession } from "@/server/auth/customer/session";
import { AppError } from "@/server/errors";
import { accountRoute, MINUTE } from "@/server/http/account-route";
import { jsonOk } from "@/server/http/responses";
import { changeCustomerPassword } from "@/server/modules/customers/service";
import { changeCustomerPasswordSchema } from "@/shared/schemas/account";

export const POST = accountRoute(
  "POST /api/account/password",
  changeCustomerPasswordSchema,
  { ipLimit: { bucket: "account-password-ip", max: 10, windowMs: 15 * MINUTE } },
  async (input) => {
    const customer = await getCurrentCustomer();
    if (!customer) throw new AppError("UNAUTHORIZED", 401);
    await changeCustomerPassword(customer.id, input);
    // Other devices are signed out by the password change; keep this one signed in.
    await startCustomerSession(customer.id);
    return jsonOk({ ok: true });
  },
);
