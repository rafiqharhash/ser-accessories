import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { getAdminSession } from "./session";
import { getDb } from "@/server/db/connection";
import { isValidId } from "@/server/db/ids";
import type { AdminRole } from "@/server/db/models/AdminUser";

export interface AuthenticatedAdmin {
  id: string;
  username: string;
  email?: string;
  name: string;
  role: AdminRole;
  mustChangePassword: boolean;
}

interface GuardOptions {
  roles?: AdminRole[];
  /**
   * Accounts with a temporary password (for example the seeded admin / 123) may only
   * reach the routes that let them set a new one. Everything else answers
   * PASSWORD_CHANGE_REQUIRED until they do.
   */
  allowPendingPasswordChange?: boolean;
}

export async function verifyActiveAdmin(): Promise<AuthenticatedAdmin | null> {
  const session = await getAdminSession();
  if (!session || !isValidId(session.sub)) return null;

  const user = await getDb().adminUser.findUnique({
    where: { id: session.sub },
    select: {
      id: true,
      username: true,
      email: true,
      name: true,
      role: true,
      active: true,
      mustChangePassword: true,
      passwordChangedAt: true,
    },
  });

  if (!user || !user.active) return null;

  // A password change signs out every session that was opened before it.
  if (user.passwordChangedAt) {
    const changedAt = Math.floor(new Date(user.passwordChangedAt).getTime() / 1000);
    if (session.issuedAt < changedAt) return null;
  }

  return {
    id: user.id,
    username: user.username,
    ...(user.email ? { email: user.email } : {}),
    name: user.name,
    role: user.role,
    mustChangePassword: user.mustChangePassword === true,
  };
}

function deny(code: string, message: string, status: number): NextResponse {
  return NextResponse.json(
    { error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function requireAdminApi(
  options?: GuardOptions,
): Promise<
  { ok: true; admin: AuthenticatedAdmin } | { ok: false; response: NextResponse }
> {
  const admin = await verifyActiveAdmin();
  if (!admin) {
    return { ok: false, response: deny("UNAUTHORIZED", "Authentication required", 401) };
  }

  if (admin.mustChangePassword && !options?.allowPendingPasswordChange) {
    return {
      ok: false,
      response: deny("PASSWORD_CHANGE_REQUIRED", "Set a new password first", 403),
    };
  }

  if (options?.roles && !options.roles.includes(admin.role)) {
    return { ok: false, response: deny("FORBIDDEN", "Insufficient permissions", 403) };
  }

  return { ok: true, admin };
}

export async function requireAdminPage(
  locale: string,
  options?: GuardOptions,
): Promise<AuthenticatedAdmin> {
  const admin = await verifyActiveAdmin();
  if (!admin) {
    redirect(`/${locale}/admin/login`);
  }
  if (admin.mustChangePassword && !options?.allowPendingPasswordChange) {
    redirect(`/${locale}/admin/account`);
  }
  if (options?.roles && !options.roles.includes(admin.role)) {
    redirect(`/${locale}/admin`);
  }
  return admin;
}
