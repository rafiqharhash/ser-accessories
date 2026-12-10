import { startCustomerSession } from "@/server/auth/customer/session";
import { accountRoute, MINUTE } from "@/server/http/account-route";
import { jsonOk } from "@/server/http/responses";
import { signInCustomer } from "@/server/modules/customers/service";
import { signInSchema } from "@/shared/schemas/account";

export const POST = accountRoute(
  "POST /api/account/sign-in",
  signInSchema,
  {
    ipLimit: { bucket: "account-signin-ip", max: 30, windowMs: 15 * MINUTE },
    extraLimits: (input) => [
      { bucket: "account-signin-email", key: input.email, max: 8, windowMs: 15 * MINUTE },
    ],
  },
  async (input) => {
    const customerId = await signInCustomer(input);
    await startCustomerSession(customerId);
    return jsonOk({ ok: true });
  },
);
