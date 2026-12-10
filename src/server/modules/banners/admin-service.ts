import { AppError } from "@/server/errors";
import { revalidateTag } from "next/cache";
import type { AuthenticatedAdmin } from "@/server/auth/admin/guard";
import { CACHE_TAGS } from "@/server/cache-tags";
import { connectDB } from "@/server/db/connection";
import { verifyS3Object } from "@/server/storage/s3";
import type { BannerInput, UpdateBannerInput } from "@/shared/schemas/admin-catalog";
import { toPublicMediaUrl } from "@/shared/schemas/upload";
import { BannerModel, type BannerDoc } from "@/server/db/models/Banner";
import type { LocalizedText } from "@/shared/types/product";

export interface AdminBannerDTO {
  id: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  image: string;
  imageKey?: string;
  link: string;
  active: boolean;
  sortOrder: number;
  version: number;
}

function serializeBanner(doc: BannerDoc): AdminBannerDTO {
  return {
    id: doc._id.toString(),
    title: { ar: doc.title.ar, en: doc.title.en },
    subtitle: { ar: doc.subtitle?.ar ?? "", en: doc.subtitle?.en ?? "" },
    image: toPublicMediaUrl(doc.imageKey || doc.image),
    ...(doc.imageKey ? { imageKey: doc.imageKey } : {}),
    link: doc.link ?? "",
    active: doc.active,
    sortOrder: doc.sortOrder,
    version: doc.version ?? 1,
  };
}

export async function listAdminBanners(): Promise<AdminBannerDTO[]> {
  await connectDB();
  const docs = await BannerModel.find({})
    .sort({ sortOrder: 1, createdAt: -1 })
    .lean<BannerDoc[]>()
    .exec();

  return docs.map(serializeBanner);
}

export async function createAdminBanner(
  input: BannerInput,
  admin: AuthenticatedAdmin,
): Promise<AdminBannerDTO> {
  await connectDB();

  let image = toPublicMediaUrl(input.image);
  if (input.imageKey) {
    const check = await verifyS3Object(input.imageKey, "banner-image");
    if (!check.ok) {
      throw new AppError("BANNER_IMAGE_INVALID", 400, { reason: check.reason });
    }
    image = toPublicMediaUrl(input.imageKey);
  }

  const maxSortDoc = await BannerModel.findOne({})
    .sort({ sortOrder: -1 })
    .select({ sortOrder: 1 })
    .lean<Pick<BannerDoc, "sortOrder"> | null>()
    .exec();

  const created = await BannerModel.create({
    title: input.title,
    subtitle: {
      ar: input.subtitle?.ar ?? "",
      en: input.subtitle?.en ?? "",
    },
    image,
    ...(input.imageKey ? { imageKey: input.imageKey } : {}),
    link: input.link ?? "",
    active: input.active,
    sortOrder: input.sortOrder ?? (maxSortDoc ? maxSortDoc.sortOrder + 1 : 0),
    version: 1,
    updatedBy: admin.id,
  });

  revalidateTag(CACHE_TAGS.banners, "max");
  return serializeBanner(created.toObject() as BannerDoc);
}

export async function updateAdminBanner(
  id: string,
  input: UpdateBannerInput,
  admin: AuthenticatedAdmin,
): Promise<AdminBannerDTO> {
  await connectDB();

  const current = await BannerModel.findById(id).lean<BannerDoc | null>().exec();
  if (!current) {
    throw new AppError("BANNER_NOT_FOUND", 404);
  }

  let image = toPublicMediaUrl(input.image);
  if (input.imageKey && input.imageKey !== current.imageKey) {
    const check = await verifyS3Object(input.imageKey, "banner-image");
    if (!check.ok) {
      throw new AppError("BANNER_IMAGE_INVALID", 400, { reason: check.reason });
    }
    image = toPublicMediaUrl(input.imageKey);
  } else if (input.imageKey) {
    image = toPublicMediaUrl(input.imageKey);
  }

  const setFields: Record<string, unknown> = {
    title: input.title,
    subtitle: {
      ar: input.subtitle?.ar ?? "",
      en: input.subtitle?.en ?? "",
    },
    image,
    link: input.link ?? "",
    active: input.active,
    ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    updatedBy: admin.id,
  };
  const unsetFields: Record<string, 1> = {};
  if (input.imageKey) {
    setFields.imageKey = input.imageKey;
  } else {
    unsetFields.imageKey = 1;
  }

  const updated = await BannerModel.findOneAndUpdate(
    {
      _id: id,
      $or: [
        { version: input.version },
        ...(input.version === 1 ? [{ version: { $exists: false } }] : []),
      ],
    },
    {
      $set: setFields,
      ...(Object.keys(unsetFields).length > 0 ? { $unset: unsetFields } : {}),
      $inc: { version: 1 },
    },
    { new: true },
  )
    .lean<BannerDoc | null>()
    .exec();

  if (!updated) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  revalidateTag(CACHE_TAGS.banners, "max");
  return serializeBanner(updated);
}

export async function deleteAdminBanner(id: string): Promise<void> {
  await connectDB();
  const res = await BannerModel.deleteOne({ _id: id }).exec();
  if (res.deletedCount === 0) {
    throw new AppError("BANNER_NOT_FOUND", 404);
  }
  revalidateTag(CACHE_TAGS.banners, "max");
}

export async function reorderAdminBanners(
  orderedIds: string[],
  admin: AuthenticatedAdmin,
): Promise<AdminBannerDTO[]> {
  await connectDB();

  await Promise.all(
    orderedIds.map((id, index) =>
      BannerModel.updateOne(
        { _id: id },
        { $set: { sortOrder: index, updatedBy: admin.id }, $inc: { version: 1 } },
      ).exec(),
    ),
  );

  revalidateTag(CACHE_TAGS.banners, "max");
  return listAdminBanners();
}
