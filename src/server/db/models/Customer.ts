import type { Customer } from "@/generated/prisma/client";
import { opt } from "./_util";

export interface CustomerDoc {
  _id: string;
  email: string;
  name: string;
  passwordHash: string;
  /** Preferred language for emails. */
  locale: "ar" | "en";
  /** Set once the customer clicks the link in the verification email. */
  emailVerifiedAt?: Date;
  /** Sessions issued before this moment are no longer accepted. */
  passwordChangedAt?: Date;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export function toCustomerDoc(row: Customer): CustomerDoc {
  return {
    _id: row.id,
    email: row.email,
    name: row.name,
    passwordHash: row.passwordHash,
    locale: row.locale,
    emailVerifiedAt: opt(row.emailVerifiedAt),
    passwordChangedAt: opt(row.passwordChangedAt),
    lastLoginAt: opt(row.lastLoginAt),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
