import type { MetadataRoute } from "next";
import { buildAbsoluteUrl } from "@/server/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/admin",
          "/ar/admin",
          "/en/admin",
          "/checkout",
          "/ar/checkout",
          "/en/checkout",
          "/order",
          "/ar/order",
          "/en/order",
          "/track",
          "/ar/track",
          "/en/track",
          "/ar/design-system",
          "/en/design-system",
        ],
      },
    ],
    sitemap: buildAbsoluteUrl("/sitemap.xml"),
  };
}
