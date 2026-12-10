import { AppError } from "@/server/errors";
import { revalidateTag } from "next/cache";
import type { AuthenticatedAdmin } from "@/server/auth/admin/guard";
import { CACHE_TAGS } from "@/server/cache-tags";
import { getDb } from "@/server/db/connection";
import { newId } from "@/server/db/ids";
import { verifyS3Object } from "@/server/storage/s3";
import type { BannerInput, UpdateBannerInput } from "@/shared/schemas/admin-catalog";
import { toPublicMediaUrl } from "@/shared/schemas/upload";
import { toBannerDoc, type BannerDoc } from "@/server/db/models/Banner";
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
  const rows = await getDb().banner.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
  });

  return rows.map((row) => serializeBanner(toBannerDoc(row)));
}

export async function createAdminBanner(
  input: BannerInput,
  admin: AuthenticatedAdmin,
): Promise<AdminBannerDTO> {
  const db = getDb();

  let image = toPublicMediaUrl(input.image);
  if (input.imageKey) {
    const check = await verifyS3Object(input.imageKey, "banner-image");
    if (!check.ok) {
      throw new AppError("BANNER_IMAGE_INVALID", 400, { reason: check.reason });
    }
    image = toPublicMediaUrl(input.imageKey);
  }

  const maxSort = await db.banner.aggregate({ _max: { sortOrder: true } });
  const nextSort = maxSort._max.sortOrder;

  const created = await db.banner.create({
    data: {
      id: newId(),
      titleAr: input.title.ar,
      titleEn: input.title.en,
      subtitleAr: input.subtitle?.ar ?? "",
      subtitleEn: input.subtitle?.en ?? "",
      image,
      imageKey: input.imageKey || null,
      link: input.link ?? "",
      active: input.active,
      sortOrder: input.sortOrder ?? (nextSort !== null ? nextSort + 1 : 0),
      version: 1,
      updatedBy: admin.id,
    },
  });

  revalidateTag(CACHE_TAGS.banners, "max");
  return serializeBanner(toBannerDoc(created));
}

export async function updateAdminBanner(
  id: string,
  input: UpdateBannerInput,
  admin: AuthenticatedAdmin,
): Promise<AdminBannerDTO> {
  const db = getDb();

  const currentRow = await db.banner.findUnique({ where: { id } });
  const current: BannerDoc | null = currentRow ? toBannerDoc(currentRow) : null;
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

  const result = await db.banner.updateMany({
    where: { id, version: input.version },
    data: {
      titleAr: input.title.ar,
      titleEn: input.title.en,
      subtitleAr: input.subtitle?.ar ?? "",
      subtitleEn: input.subtitle?.en ?? "",
      image,
      imageKey: input.imageKey || null,
      link: input.link ?? "",
      active: input.active,
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      updatedBy: admin.id,
      version: { increment: 1 },
    },
  });

  if (result.count === 0) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  const updated = await db.banner.findUnique({ where: { id } });
  if (!updated) {
    throw new AppError("BANNER_NOT_FOUND", 404);
  }

  revalidateTag(CACHE_TAGS.banners, "max");
  return serializeBanner(toBannerDoc(updated));
}

export async function deleteAdminBanner(id: string): Promise<void> {
  const res = await getDb().banner.deleteMany({ where: { id } });
  if (res.count === 0) {
    throw new AppError("BANNER_NOT_FOUND", 404);
  }
  revalidateTag(CACHE_TAGS.banners, "max");
}

export async function reorderAdminBanners(
  orderedIds: string[],
  admin: AuthenticatedAdmin,
): Promise<AdminBannerDTO[]> {
  const db = getDb();
  await db.$transaction(
    orderedIds.map((id, index) =>
      db.banner.updateMany({
        where: { id },
        data: { sortOrder: index, updatedBy: admin.id, version: { increment: 1 } },
      }),
    ),
  );

  revalidateTag(CACHE_TAGS.banners, "max");
  return listAdminBanners();
}
