import bcrypt from "bcryptjs";
import type { AuthenticatedAdmin } from "@/server/auth/admin/guard";
import { getDb } from "@/server/db/connection";
import { isUniqueViolation } from "@/server/db/errors";
import { newId } from "@/server/db/ids";
import {
  toAdminUserDoc,
  type AdminRole,
  type AdminUserDoc,
} from "@/server/db/models/AdminUser";
import { AppError } from "@/server/errors";
import {
  createAdminSchema,
  type ChangePasswordInput,
  type CreateAdminInput,
  type UpdateAdminInput,
} from "@/shared/schemas/admin-catalog";

const BCRYPT_ROUNDS = 12;

export interface AdminTeamMemberDTO {
  id: string;
  username: string;
  email?: string;
  name: string;
  role: AdminRole;
  active: boolean;
  mustChangePassword: boolean;
  passwordChangedAt?: string;
  createdAt: string;
}

function serializeMember(doc: Omit<AdminUserDoc, "passwordHash">): AdminTeamMemberDTO {
  return {
    id: doc._id.toString(),
    username: doc.username,
    ...(doc.email ? { email: doc.email } : {}),
    name: doc.name,
    role: doc.role,
    active: doc.active,
    mustChangePassword: Boolean(doc.mustChangePassword),
    ...(doc.passwordChangedAt
      ? { passwordChangedAt: new Date(doc.passwordChangedAt).toISOString() }
      : {}),
    createdAt: new Date(doc.createdAt).toISOString(),
  };
}

export async function listAdminTeam(): Promise<AdminTeamMemberDTO[]> {
  const rows = await getDb().adminUser.findMany({
    // Enum columns sort by declaration order: owner before staff, as before.
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
  });

  return rows.map((row) => serializeMember(toAdminUserDoc(row)));
}

/** An owner adds another admin. The new admin must replace the password at first sign in. */
export async function createAdmin(
  rawInput: CreateAdminInput,
  owner: AuthenticatedAdmin,
): Promise<AdminTeamMemberDTO> {
  const input = createAdminSchema.parse(rawInput);
  const db = getDb();

  if (await db.adminUser.findUnique({ where: { username: input.username } })) {
    throw new AppError("USERNAME_EXISTS", 409);
  }
  if (input.email && (await db.adminUser.findUnique({ where: { email: input.email } }))) {
    throw new AppError("EMAIL_EXISTS", 409);
  }

  try {
    const created = await db.adminUser.create({
      data: {
        id: newId(),
        username: input.username,
        email: input.email || null,
        name: input.name,
        passwordHash: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
        role: input.role,
        active: true,
        mustChangePassword: true,
        updatedBy: owner.id,
      },
    });
    return serializeMember(toAdminUserDoc(created));
  } catch (error) {
    // Lost a race with another create for the same username or email.
    if (isUniqueViolation(error)) throw new AppError("USERNAME_EXISTS", 409);
    throw error;
  }
}

/** Turn access on or off, change the role, or set a new temporary password. */
export async function updateAdmin(
  targetId: string,
  input: UpdateAdminInput,
  owner: AuthenticatedAdmin,
): Promise<AdminTeamMemberDTO> {
  const db = getDb();

  const targetRow = await db.adminUser.findUnique({ where: { id: targetId } });
  if (!targetRow) throw new AppError("USER_NOT_FOUND", 404);
  const target = toAdminUserDoc(targetRow);

  const isSelf = target._id === owner.id;
  if (isSelf && (input.active === false || (input.role && input.role !== target.role))) {
    throw new AppError("CANNOT_CHANGE_SELF", 400);
  }
  if (isSelf && input.newPassword) {
    // Your own password is changed on the account page, which asks for the current one.
    throw new AppError("USE_ACCOUNT_PAGE", 400);
  }

  const losesOwner =
    target.role === "owner" &&
    target.active &&
    (input.active === false || (input.role !== undefined && input.role !== "owner"));
  if (losesOwner) {
    const otherOwners = await db.adminUser.count({
      where: { id: { not: target._id }, role: "owner", active: true },
    });
    if (otherOwners === 0) throw new AppError("LAST_OWNER", 400);
  }

  const setFields: {
    updatedBy: string;
    active?: boolean;
    role?: AdminRole;
    passwordHash?: string;
    mustChangePassword?: boolean;
    passwordChangedAt?: Date;
  } = { updatedBy: owner.id };
  if (input.active !== undefined) setFields.active = input.active;
  if (input.role !== undefined) setFields.role = input.role;
  if (input.newPassword) {
    setFields.passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
    setFields.mustChangePassword = true;
    // Sign the admin out everywhere: their old password no longer works.
    setFields.passwordChangedAt = new Date();
  }

  const changed = await db.adminUser.updateMany({
    where: { id: targetId },
    data: setFields,
  });
  if (changed.count === 0) throw new AppError("USER_NOT_FOUND", 404);

  const updated = await db.adminUser.findUnique({ where: { id: targetId } });
  if (!updated) throw new AppError("USER_NOT_FOUND", 404);

  return serializeMember(toAdminUserDoc(updated));
}

export async function changeOwnPassword(
  input: ChangePasswordInput,
  admin: AuthenticatedAdmin,
): Promise<void> {
  const db = getDb();

  const user = await db.adminUser.findUnique({ where: { id: admin.id } });
  if (!user || !user.active) throw new AppError("UNAUTHORIZED", 401);

  if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
    throw new AppError("CURRENT_PASSWORD_INVALID", 400);
  }
  if (await bcrypt.compare(input.newPassword, user.passwordHash)) {
    throw new AppError("PASSWORD_SAME_AS_CURRENT", 400);
  }

  await db.adminUser.update({
    where: { id: user.id },
    data: {
      passwordHash: await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS),
      mustChangePassword: false,
      passwordChangedAt: new Date(),
      updatedBy: admin.id,
    },
  });
}
