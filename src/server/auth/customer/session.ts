import { cache } from "react";
import { cookies } from "next/headers";
import { getDb } from "@/server/db/connection";
import { isValidId } from "@/server/db/ids";
import { logError } from "@/server/logger";
import {
  CUSTOMER_COOKIE_NAME,
  CUSTOMER_SESSION_MAX_AGE,
  signCustomerToken,
  verifyCustomerToken,
} from "./token";

export interface CurrentCustomer {
  id: string;
  email: string;
  name: string;
  locale: "ar" | "en";
}

export async function startCustomerSession(customerId: string): Promise<void> {
  const store = await cookies();
  store.set(CUSTOMER_COOKIE_NAME, await signCustomerToken(customerId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: CUSTOMER_SESSION_MAX_AGE,
  });
}

export async function endCustomerSession(): Promise<void> {
  const store = await cookies();
  store.delete(CUSTOMER_COOKIE_NAME);
}

/**
 * The signed-in, verified customer for this request, or null.
 * Cached per request so layouts and pages share one database read.
 */
export const getCurrentCustomer = cache(async (): Promise<CurrentCustomer | null> => {
  const store = await cookies();
  const claims = await verifyCustomerToken(store.get(CUSTOMER_COOKIE_NAME)?.value);
  if (!claims || !isValidId(claims.sub)) return null;

  try {
    const customer = await getDb().customer.findUnique({
      where: { id: claims.sub },
      select: {
        id: true,
        email: true,
        name: true,
        locale: true,
        emailVerifiedAt: true,
        passwordChangedAt: true,
      },
    });

    if (!customer || !customer.emailVerifiedAt) return null;
    if (customer.passwordChangedAt) {
      const changedAt = Math.floor(new Date(customer.passwordChangedAt).getTime() / 1000);
      if (claims.issuedAt < changedAt) return null;
    }

    return {
      id: customer.id,
      email: customer.email,
      name: customer.name,
      locale: customer.locale,
    };
  } catch (error) {
    // A database outage must not take the whole storefront down; treat as signed out.
    logError("getCurrentCustomer", error);
    return null;
  }
});
