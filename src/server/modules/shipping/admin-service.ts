import { AppError } from "@/server/errors";
import { revalidateTag } from "next/cache";
import type { AuthenticatedAdmin } from "@/server/auth/admin/guard";
import { CACHE_TAGS } from "@/server/cache-tags";
import { getDb } from "@/server/db/connection";
import { toShippingZoneDoc, type ShippingZoneDoc } from "@/server/db/models/ShippingZone";
import type { LocalizedText } from "@/shared/types/product";

export interface AdminShippingZoneDTO {
  id: string;
  governorate: LocalizedText;
  fee: number;
  active: boolean;
  version: number;
}

function serializeZone(doc: ShippingZoneDoc): AdminShippingZoneDTO {
  return {
    id: doc._id.toString(),
    governorate: { ar: doc.governorate.ar, en: doc.governorate.en },
    fee: doc.fee,
    active: doc.active,
    version: doc.version ?? 1,
  };
}

export async function listAdminShippingZones(): Promise<AdminShippingZoneDTO[]> {
  const rows = await getDb().shippingZone.findMany({
    orderBy: { governorateEn: "asc" },
  });

  return rows.map((row) => serializeZone(toShippingZoneDoc(row)));
}

export async function updateAdminShippingZone(params: {
  id: string;
  fee: number;
  active: boolean;
  version: number;
  admin: AuthenticatedAdmin;
}): Promise<AdminShippingZoneDTO> {
  const db = getDb();

  const current = await db.shippingZone.findUnique({
    where: { id: params.id },
    select: { id: true },
  });
  if (!current) {
    throw new AppError("ZONE_NOT_FOUND", 404);
  }

  const result = await db.shippingZone.updateMany({
    where: { id: params.id, version: params.version },
    data: {
      fee: Math.round(params.fee),
      active: params.active,
      updatedBy: params.admin.id,
      version: { increment: 1 },
    },
  });

  if (result.count === 0) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  const updated = await db.shippingZone.findUnique({ where: { id: params.id } });
  if (!updated) {
    throw new AppError("ZONE_NOT_FOUND", 404);
  }

  revalidateTag(CACHE_TAGS.shippingZones, "max");
  return serializeZone(toShippingZoneDoc(updated));
}

export async function bulkUpdateShippingFee(params: {
  ids: string[];
  fee: number;
  admin: AuthenticatedAdmin;
}): Promise<AdminShippingZoneDTO[]> {
  await getDb().shippingZone.updateMany({
    where: { id: { in: params.ids } },
    data: {
      fee: Math.round(params.fee),
      updatedBy: params.admin.id,
      version: { increment: 1 },
    },
  });

  revalidateTag(CACHE_TAGS.shippingZones, "max");
  return listAdminShippingZones();
}
