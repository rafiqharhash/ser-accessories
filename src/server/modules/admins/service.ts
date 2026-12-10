import bcrypt from "bcryptjs";
import type { AuthenticatedAdmin } from "@/server/auth/admin/guard";
import { connectDB } from "@/server/db/connection";
import {
  AdminUserModel,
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

function serializeMember(doc: AdminUserDoc): AdminTeamMemberDTO {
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
  await connectDB();
  const docs = await AdminUserModel.find({})
    .select({ passwordHash: 0 })
    .sort({ role: 1, createdAt: 1 })
    .lean<AdminUserDoc[]>()
    .exec();

  return docs.map(serializeMember);
}

/** An owner adds another admin. The new admin must replace the password at first sign in. */
export async function createAdmin(
  rawInput: CreateAdminInput,
  owner: AuthenticatedAdmin,
): Promise<AdminTeamMemberDTO> {
  const input = createAdminSchema.parse(rawInput);
  await connectDB();

  if (await AdminUserModel.exists({ username: input.username }).exec()) {
    throw new AppError("USERNAME_EXISTS", 409);
  }
  if (input.email && (await AdminUserModel.exists({ email: input.email }).exec())) {
    throw new AppError("EMAIL_EXISTS", 409);
  }

  const created = await AdminUserModel.create({
    username: input.username,
    ...(input.email ? { email: input.email } : {}),
    name: input.name,
    passwordHash: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
    role: input.role,
    active: true,
    mustChangePassword: true,
    updatedBy: owner.id,
  });

  return serializeMember(created.toObject() as AdminUserDoc);
}

/** Turn access on or off, change the role, or set a new temporary password. */
export async function updateAdmin(
  targetId: string,
  input: UpdateAdminInput,
  owner: AuthenticatedAdmin,
): Promise<AdminTeamMemberDTO> {
  await connectDB();

  const target = await AdminUserModel.findById(targetId)
    .lean<AdminUserDoc | null>()
    .exec();
  if (!target) throw new AppError("USER_NOT_FOUND", 404);

  const isSelf = target._id.toString() === owner.id;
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
    const otherOwners = await AdminUserModel.countDocuments({
      _id: { $ne: target._id },
      role: "owner",
      active: true,
    }).exec();
    if (otherOwners === 0) throw new AppError("LAST_OWNER", 400);
  }

  const setFields: Record<string, unknown> = { updatedBy: owner.id };
  if (input.active !== undefined) setFields.active = input.active;
  if (input.role !== undefined) setFields.role = input.role;
  if (input.newPassword) {
    setFields.passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
    setFields.mustChangePassword = true;
    // Sign the admin out everywhere: their old password no longer works.
    setFields.passwordChangedAt = new Date();
  }

  const updated = await AdminUserModel.findByIdAndUpdate(
    targetId,
    { $set: setFields },
    { returnDocument: "after" },
  )
    .select({ passwordHash: 0 })
    .lean<AdminUserDoc | null>()
    .exec();
  if (!updated) throw new AppError("USER_NOT_FOUND", 404);

  return serializeMember(updated);
}

export async function changeOwnPassword(
  input: ChangePasswordInput,
  admin: AuthenticatedAdmin,
): Promise<void> {
  await connectDB();

  const user = await AdminUserModel.findById(admin.id).lean<AdminUserDoc | null>().exec();
  if (!user || !user.active) throw new AppError("UNAUTHORIZED", 401);

  if (!(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
    throw new AppError("CURRENT_PASSWORD_INVALID", 400);
  }
  if (await bcrypt.compare(input.newPassword, user.passwordHash)) {
    throw new AppError("PASSWORD_SAME_AS_CURRENT", 400);
  }

  await AdminUserModel.updateOne(
    { _id: user._id },
    {
      $set: {
        passwordHash: await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS),
        mustChangePassword: false,
        passwordChangedAt: new Date(),
        updatedBy: admin.id,
      },
    },
  ).exec();
}
