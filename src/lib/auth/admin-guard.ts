import { NextResponse } from "next/server";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth/session";
import { connectDB } from "@/lib/db";
import { AdminUserModel, type AdminRole, type AdminUserDoc } from "@/models/AdminUser";

export interface AuthenticatedAdmin {
  id: string;
  email: string;
  name: string;
  role: AdminRole;
  mustChangePassword: boolean;
}

export async function verifyActiveAdmin(): Promise<AuthenticatedAdmin | null> {
  const session = await getAdminSession();
  if (!session) return null;

  await connectDB();
  const user = await AdminUserModel.findById(session.sub)
    .select({
      email: 1,
      name: 1,
      role: 1,
      active: 1,
      mustChangePassword: 1,
      passwordChangedAt: 1,
    })
    .lean<AdminUserDoc | null>()
    .exec();

  if (!user || !user.active) return null;

  // Treat seeded pre-5B owners (no passwordChangedAt) as needing a password change too.
  const mustChangePassword =
    user.mustChangePassword === true ||
    (user.role === "owner" &&
      user.mustChangePassword === undefined &&
      !user.passwordChangedAt);

  return {
    id: user._id.toString(),
    email: user.email,
    name: user.name,
    role: user.role,
    mustChangePassword,
  };
}

export async function requireAdminApi(options?: {
  roles?: AdminRole[];
}): Promise<
  { ok: true; admin: AuthenticatedAdmin } | { ok: false; response: NextResponse }
> {
  const admin = await verifyActiveAdmin();
  if (!admin) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }

  if (options?.roles && !options.roles.includes(admin.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: { code: "FORBIDDEN", message: "Insufficient permissions" } },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }

  return { ok: true, admin };
}

export async function requireAdminPage(
  locale: string,
  options?: { roles?: AdminRole[] },
): Promise<AuthenticatedAdmin> {
  const admin = await verifyActiveAdmin();
  if (!admin) {
    redirect(`/${locale}/admin/login`);
  }
  if (options?.roles && !options.roles.includes(admin.role)) {
    redirect(`/${locale}/admin`);
  }
  return admin;
}
