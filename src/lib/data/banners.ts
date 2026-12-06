import { unstable_cache } from "next/cache";
import { connectDB } from "@/lib/db";
import { CACHE_TAGS } from "@/lib/data/cache-tags";
import { toPublicMediaUrl } from "@/lib/schemas/upload";
import { BannerModel, type BannerDoc } from "@/models/Banner";
import type { LocalizedText } from "@/types/product";

export interface PublicBannerDTO {
  id: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  image: string;
  link: string;
}

const getActiveBannersCached = unstable_cache(
  async (): Promise<PublicBannerDTO[]> => {
    await connectDB();
    const docs = await BannerModel.find({ active: true })
      .sort({ sortOrder: 1, createdAt: -1 })
      .lean<BannerDoc[]>()
      .exec();

    return docs.map((doc) => ({
      id: doc._id.toString(),
      title: { ar: doc.title.ar, en: doc.title.en },
      subtitle: { ar: doc.subtitle.ar, en: doc.subtitle.en },
      image: toPublicMediaUrl(doc.imageKey || doc.image),
      link: doc.link || "/shop",
    }));
  },
  ["banners:active"],
  { tags: [CACHE_TAGS.banners], revalidate: 300 },
);

export async function getActiveBanners(): Promise<PublicBannerDTO[]> {
  return getActiveBannersCached();
}
