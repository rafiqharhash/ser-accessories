import type { Settings } from "@/generated/prisma/client";
import type { LocalizedText } from "@/shared/types/product";
import { opt } from "./_util";

/** The store settings live in a single row with this id. */
export const SETTINGS_ID = 1;

export interface SettingsDoc {
  instapayHandle: string;
  vodafoneCashNumber: string;
  whatsappNumber: string;
  contactEmail: string;
  freeShippingThreshold?: number;
  staleOrderExpiryHours?: number;
  storeName?: LocalizedText;
  announcementBar?: LocalizedText;
  version: number;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export function toSettingsDoc(row: Settings): SettingsDoc {
  return {
    instapayHandle: row.instapayHandle,
    vodafoneCashNumber: row.vodafoneCashNumber,
    whatsappNumber: row.whatsappNumber,
    contactEmail: row.contactEmail,
    freeShippingThreshold: opt(row.freeShippingThreshold),
    staleOrderExpiryHours: row.staleOrderExpiryHours,
    storeName: { ar: row.storeNameAr, en: row.storeNameEn },
    announcementBar: { ar: row.announcementBarAr, en: row.announcementBarEn },
    version: row.version,
    updatedBy: opt(row.updatedBy),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
