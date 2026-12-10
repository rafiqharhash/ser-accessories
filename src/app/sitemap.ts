import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { CATEGORY_SLUGS } from "@/shared/catalog";
import { connectDB } from "@/server/db/connection";
import { buildAbsoluteUrl } from "@/server/seo";
import { ProductModel, type ProductDoc } from "@/server/db/models/Product";

export const dynamic = "force-dynamic";

const STATIC_STORE_ROUTES = [
  "",
  "/shop",
  ...Object.values(CATEGORY_SLUGS).map((slug) => `/shop/${slug}`),
] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [];
  const now = new Date();

  for (const pathSuffix of STATIC_STORE_ROUTES) {
    const languages = Object.fromEntries(
      routing.locales.map((l) => [l, buildAbsoluteUrl(`/${l}${pathSuffix}`)]),
    );

    for (const locale of routing.locales) {
      entries.push({
        url: buildAbsoluteUrl(`/${locale}${pathSuffix}`),
        lastModified: now,
        changeFrequency: pathSuffix === "" ? "daily" : "weekly",
        priority: pathSuffix === "" ? 1.0 : 0.8,
        alternates: { languages },
      });
    }
  }

  try {
    await connectDB();
    const products = await ProductModel.find({ active: true })
      .sort({ sortOrder: 1, createdAt: -1 })
      .select({ slug: 1, updatedAt: 1 })
      .lean<Array<Pick<ProductDoc, "slug" | "updatedAt">>>()
      .exec();

    for (const product of products) {
      const pathSuffix = `/product/${product.slug}`;
      const languages = Object.fromEntries(
        routing.locales.map((l) => [l, buildAbsoluteUrl(`/${l}${pathSuffix}`)]),
      );

      for (const locale of routing.locales) {
        entries.push({
          url: buildAbsoluteUrl(`/${locale}${pathSuffix}`),
          lastModified: product.updatedAt ? new Date(product.updatedAt) : now,
          changeFrequency: "weekly",
          priority: 0.7,
          alternates: { languages },
        });
      }
    }
  } catch {
    // Degrade gracefully when DB is unreachable (e.g. build/health checks).
  }

  return entries;
}
