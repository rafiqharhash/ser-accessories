import type { ShippingZone } from "@/generated/prisma/client";
import type { LocalizedText } from "@/shared/types/product";
import { opt } from "./_util";

export interface ShippingZoneDoc {
  _id: string;
  governorate: LocalizedText;
  fee: number;
  active: boolean;
  version: number;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export function toShippingZoneDoc(row: ShippingZone): ShippingZoneDoc {
  return {
    _id: row.id,
    governorate: { ar: row.governorateAr, en: row.governorateEn },
    fee: row.fee,
    active: row.active,
    version: row.version,
    updatedBy: opt(row.updatedBy),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
