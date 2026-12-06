import { revalidateTag } from "next/cache";
import type { AuthenticatedAdmin } from "@/lib/auth/admin-guard";
import { CACHE_TAGS } from "@/lib/data/cache-tags";
import { connectDB } from "@/lib/db";
import { OrderError } from "@/lib/orders/service";
import { ShippingZoneModel, type ShippingZoneDoc } from "@/models/ShippingZone";
import type { LocalizedText } from "@/types/product";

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
  await connectDB();
  const docs = await ShippingZoneModel.find({})
    .sort({ "governorate.en": 1 })
    .lean<ShippingZoneDoc[]>()
    .exec();

  return docs.map(serializeZone);
}

export async function updateAdminShippingZone(params: {
  id: string;
  fee: number;
  active: boolean;
  version: number;
  admin: AuthenticatedAdmin;
}): Promise<AdminShippingZoneDTO> {
  await connectDB();

  const current = await ShippingZoneModel.findById(params.id)
    .lean<ShippingZoneDoc | null>()
    .exec();
  if (!current) {
    throw new OrderError("ZONE_NOT_FOUND", 404);
  }

  const updated = await ShippingZoneModel.findOneAndUpdate(
    {
      _id: params.id,
      $or: [
        { version: params.version },
        ...(params.version === 1 ? [{ version: { $exists: false } }] : []),
      ],
    },
    {
      $set: {
        fee: Math.round(params.fee),
        active: params.active,
        updatedBy: params.admin.id,
      },
      $inc: { version: 1 },
    },
    { new: true },
  )
    .lean<ShippingZoneDoc | null>()
    .exec();

  if (!updated) {
    throw new OrderError("VERSION_CONFLICT", 409);
  }

  revalidateTag(CACHE_TAGS.shippingZones, "max");
  return serializeZone(updated);
}

export async function bulkUpdateShippingFee(params: {
  ids: string[];
  fee: number;
  admin: AuthenticatedAdmin;
}): Promise<AdminShippingZoneDTO[]> {
  await connectDB();

  await ShippingZoneModel.updateMany(
    { _id: { $in: params.ids } },
    {
      $set: { fee: Math.round(params.fee), updatedBy: params.admin.id },
      $inc: { version: 1 },
    },
  ).exec();

  revalidateTag(CACHE_TAGS.shippingZones, "max");
  return listAdminShippingZones();
}
