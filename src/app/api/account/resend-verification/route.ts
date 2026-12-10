import { accountRoute, HOUR } from "@/server/http/account-route";
import { jsonOk } from "@/server/http/responses";
import { resendVerification } from "@/server/modules/customers/service";
import { emailRequestSchema } from "@/shared/schemas/account";

export const POST = accountRoute(
  "POST /api/account/resend-verification",
  emailRequestSchema,
  {
    ipLimit: { bucket: "account-resend-ip", max: 10, windowMs: HOUR },
    extraLimits: (input) => [
      { bucket: "account-resend-email", key: input.email, max: 3, windowMs: HOUR },
    ],
  },
  async (input) => {
    await resendVerification(input);
    // Same answer whether or not the address has an account.
    return jsonOk({ ok: true }, 202);
  },
);
