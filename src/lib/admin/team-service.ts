import bcrypt from "bcryptjs";
import type { AuthenticatedAdmin } from "@/lib/auth/admin-guard";
import { connectDB } from "@/lib/db";
import { OrderError } from "@/lib/orders/service";
import type {
  ChangePasswordInput,
  CreateStaffInput,
  UpdateStaffInput,
} from "@/lib/schemas/admin-5b";
import { AdminUserModel, type AdminRole, type AdminUserDoc } from "@/models/AdminUser";

export interface AdminTeamMemberDTO {
  id: string;
  email: string;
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
    email: doc.email,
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

export async function createStaffMember(
  input: CreateStaffInput,
  owner: AuthenticatedAdmin,
): Promise<AdminTeamMemberDTO> {
  await connectDB();

  const email = input.email.toLowerCase();
  const exists = await AdminUserModel.exists({ email }).exec();
  if (exists) {
    throw new OrderError("EMAIL_EXISTS", 409);
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const created = await AdminUserModel.create({
    email,
    name: input.name,
    passwordHash,
    role: "staff",
    active: true,
    mustChangePassword: true,
    updatedBy: owner.id,
  });

  return serializeMember(created.toObject() as AdminUserDoc);
}

export async function updateStaffMember(
  targetId: string,
  input: UpdateStaffInput,
  owner: AuthenticatedAdmin,
): Promise<AdminTeamMemberDTO> {
  await connectDB();

  const target = await AdminUserModel.findById(targetId)
    .lean<AdminUserDoc | null>()
    .exec();

  if (!target) {
    throw new OrderError("USER_NOT_FOUND", 404);
  }

  // Single owner role stays protected; owners cannot be disabled or modified here.
  if (target.role === "owner") {
    throw new OrderError("OWNER_PROTECTED", 403);
  }

  if (input.active === false && target._id.toString() === owner.id) {
    throw new OrderError("CANNOT_DISABLE_SELF", 400);
  }

  const setFields: Record<string, unknown> = {
    updatedBy: owner.id,
  };
  if (input.active !== undefined) {
    setFields.active = input.active;
  }
  if (input.newPassword) {
    setFields.passwordHash = await bcrypt.hash(input.newPassword, 12);
    setFields.mustChangePassword = true;
  }

  const updated = await AdminUserModel.findByIdAndUpdate(
    targetId,
    { $set: setFields },
    { new: true },
  )
    .select({ passwordHash: 0 })
    .lean<AdminUserDoc | null>()
    .exec();

  if (!updated) {
    throw new OrderError("USER_NOT_FOUND", 404);
  }

  return serializeMember(updated);
}

export async function changeOwnPassword(
  input: ChangePasswordInput,
  admin: AuthenticatedAdmin,
): Promise<void> {
  await connectDB();

  const user = await AdminUserModel.findById(admin.id).lean<AdminUserDoc | null>().exec();

  if (!user || !user.active) {
    throw new OrderError("UNAUTHORIZED", 401);
  }

  const currentValid = await bcrypt.compare(input.currentPassword, user.passwordHash);
  if (!currentValid) {
    throw new OrderError("CURRENT_PASSWORD_INVALID", 400);
  }

  const sameAsOld = await bcrypt.compare(input.newPassword, user.passwordHash);
  if (sameAsOld) {
    throw new OrderError("PASSWORD_SAME_AS_CURRENT", 400);
  }

  const passwordHash = await bcrypt.hash(input.newPassword, 12);
  await AdminUserModel.updateOne(
    { _id: user._id },
    {
      $set: {
        passwordHash,
        mustChangePassword: false,
        passwordChangedAt: new Date(),
        updatedBy: admin.id,
      },
    },
  ).exec();
}
