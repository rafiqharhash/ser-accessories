import { unstable_cache } from "next/cache";
import { connectDB } from "@/server/db/connection";
import { CACHE_TAGS } from "@/server/cache-tags";
import { SettingsModel, type SettingsDoc } from "@/server/db/models/Settings";
import type { LocalizedText } from "@/shared/types/product";

export interface PublicSettingsDTO {
  instapayHandle: string;
  vodafoneCashNumber: string;
  whatsappNumber: string;
  contactEmail: string;
  freeShippingThreshold?: number;
  storeName?: LocalizedText;
  announcementBar?: LocalizedText;
}

const getPublicSettingsCached = unstable_cache(
  async (): Promise<PublicSettingsDTO | null> => {
    await connectDB();
    const doc = await SettingsModel.findOne({ singletonKey: "default" })
      .lean<SettingsDoc | null>()
      .exec();

    if (!doc) return null;

    return {
      instapayHandle: doc.instapayHandle,
      vodafoneCashNumber: doc.vodafoneCashNumber,
      whatsappNumber: doc.whatsappNumber,
      contactEmail: doc.contactEmail,
      ...(doc.freeShippingThreshold !== undefined
        ? { freeShippingThreshold: doc.freeShippingThreshold }
        : {}),
      ...(doc.storeName?.ar || doc.storeName?.en
        ? {
            storeName: {
              ar: doc.storeName.ar ?? "",
              en: doc.storeName.en ?? "",
            },
          }
        : {}),
      ...(doc.announcementBar?.ar || doc.announcementBar?.en
        ? {
            announcementBar: {
              ar: doc.announcementBar.ar ?? "",
              en: doc.announcementBar.en ?? "",
            },
          }
        : {}),
    };
  },
  ["settings:public"],
  { tags: [CACHE_TAGS.settings], revalidate: 300 },
);

export async function getPublicSettings(): Promise<PublicSettingsDTO | null> {
  return getPublicSettingsCached();
}
