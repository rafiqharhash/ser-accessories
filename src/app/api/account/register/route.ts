import { accountRoute, HOUR } from "@/server/http/account-route";
import { jsonOk } from "@/server/http/responses";
import { registerCustomer } from "@/server/modules/customers/service";
import { registerSchema } from "@/shared/schemas/account";

export const POST = accountRoute(
  "POST /api/account/register",
  registerSchema,
  {
    ipLimit: { bucket: "account-register-ip", max: 10, windowMs: HOUR },
    extraLimits: (input) => [
      { bucket: "account-register-email", key: input.email, max: 3, windowMs: HOUR },
    ],
  },
  async (input) => {
    await registerCustomer(input);
    return jsonOk({ ok: true }, 202);
  },
);
