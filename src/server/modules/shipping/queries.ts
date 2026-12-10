import { unstable_cache } from "next/cache";
import { connectDB } from "@/server/db/connection";
import { CACHE_TAGS } from "@/server/cache-tags";
import { ShippingZoneModel, type ShippingZoneDoc } from "@/server/db/models/ShippingZone";
import type { LocalizedText } from "@/shared/types/product";

export interface ShippingZoneDTO {
  id: string;
  governorate: LocalizedText;
  fee: number;
}

const getActiveShippingZonesCached = unstable_cache(
  async (): Promise<ShippingZoneDTO[]> => {
    await connectDB();
    const docs = await ShippingZoneModel.find({ active: true })
      .sort({ "governorate.en": 1 })
      .lean<ShippingZoneDoc[]>()
      .exec();

    return docs.map((doc) => ({
      id: doc._id.toString(),
      governorate: { ar: doc.governorate.ar, en: doc.governorate.en },
      fee: doc.fee,
    }));
  },
  ["shipping-zones:active"],
  { tags: [CACHE_TAGS.shippingZones], revalidate: 300 },
);

export async function getActiveShippingZones(): Promise<ShippingZoneDTO[]> {
  return getActiveShippingZonesCached();
}
