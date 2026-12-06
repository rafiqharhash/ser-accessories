import { unstable_cache } from "next/cache";
import { connectDB } from "@/lib/db";
import { CACHE_TAGS } from "@/lib/data/cache-tags";
import { SettingsModel, type SettingsDoc } from "@/models/Settings";

export interface PublicSettingsDTO {
  instapayHandle: string;
  vodafoneCashNumber: string;
  whatsappNumber: string;
  contactEmail: string;
  freeShippingThreshold?: number;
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
    };
  },
  ["settings:public"],
  { tags: [CACHE_TAGS.settings], revalidate: 300 },
);

export async function getPublicSettings(): Promise<PublicSettingsDTO | null> {
  return getPublicSettingsCached();
}
