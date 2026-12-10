import { unstable_cache } from "next/cache";
import { getDb } from "@/server/db/connection";
import { CACHE_TAGS } from "@/server/cache-tags";
import { toPublicMediaUrl } from "@/shared/schemas/upload";
import { toBannerDoc } from "@/server/db/models/Banner";
import type { LocalizedText } from "@/shared/types/product";

export interface PublicBannerDTO {
  id: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  image: string;
  link: string;
}

const getActiveBannersCached = unstable_cache(
  async (): Promise<PublicBannerDTO[]> => {
    const rows = await getDb().banner.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    });

    return rows.map(toBannerDoc).map((doc) => ({
      id: doc._id,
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
