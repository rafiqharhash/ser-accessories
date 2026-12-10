import { unstable_cache } from "next/cache";
import { getDb } from "@/server/db/connection";
import { CACHE_TAGS } from "@/server/cache-tags";
import type { LocalizedText } from "@/shared/types/product";

export interface ShippingZoneDTO {
  id: string;
  governorate: LocalizedText;
  fee: number;
}

const getActiveShippingZonesCached = unstable_cache(
  async (): Promise<ShippingZoneDTO[]> => {
    const rows = await getDb().shippingZone.findMany({
      where: { active: true },
      orderBy: { governorateEn: "asc" },
    });

    return rows.map((row) => ({
      id: row.id,
      governorate: { ar: row.governorateAr, en: row.governorateEn },
      fee: row.fee,
    }));
  },
  ["shipping-zones:active"],
  { tags: [CACHE_TAGS.shippingZones], revalidate: 300 },
);

export async function getActiveShippingZones(): Promise<ShippingZoneDTO[]> {
  return getActiveShippingZonesCached();
}
