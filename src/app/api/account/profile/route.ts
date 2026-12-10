import { getCurrentCustomer } from "@/server/auth/customer/session";
import { AppError } from "@/server/errors";
import { accountRoute, HOUR } from "@/server/http/account-route";
import { jsonOk } from "@/server/http/responses";
import { updateCustomerProfile } from "@/server/modules/customers/service";
import { updateProfileSchema } from "@/shared/schemas/account";

export const PATCH = accountRoute(
  "PATCH /api/account/profile",
  updateProfileSchema,
  { ipLimit: { bucket: "account-profile-ip", max: 60, windowMs: HOUR } },
  async (input) => {
    const customer = await getCurrentCustomer();
    if (!customer) throw new AppError("UNAUTHORIZED", 401);
    await updateCustomerProfile(customer.id, input);
    return jsonOk({ ok: true });
  },
);
