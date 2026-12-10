import type { AdminUser } from "@/generated/prisma/client";
import { opt } from "./_util";

/** owner = full admin (can manage admins and settings); staff = day to day store work. */
export type AdminRole = "owner" | "staff";

export interface AdminUserDoc {
  _id: string;
  /** Sign-in name, e.g. "admin". Lower case, unique. */
  username: string;
  /** Optional contact address; also accepted at sign in. */
  email?: string;
  passwordHash: string;
  name: string;
  role: AdminRole;
  active: boolean;
  mustChangePassword: boolean;
  passwordChangedAt?: Date;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export function toAdminUserDoc(row: AdminUser): AdminUserDoc {
  return {
    _id: row.id,
    username: row.username,
    email: opt(row.email),
    passwordHash: row.passwordHash,
    name: row.name,
    role: row.role,
    active: row.active,
    mustChangePassword: row.mustChangePassword,
    passwordChangedAt: opt(row.passwordChangedAt),
    updatedBy: opt(row.updatedBy),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
