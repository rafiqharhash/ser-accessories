import type { Metadata } from "next";
import { routing, type Locale } from "@/i18n/routing";
import { getSiteUrlString } from "@/server/config/env";
import { localize } from "@/shared/utils/format";
import type { Product } from "@/shared/types/product";

export const DEFAULT_OG_IMAGE = "/og-default.png";

export function getSiteUrl(): URL {
  return new URL(getSiteUrlString());
}

export function buildAbsoluteUrl(pathname: string): string {
  const base = getSiteUrlString();
  const normalized = pathname.startsWith("/") ? pathname : `/${pathname}`;
  return `${base}${normalized}`;
}

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === "/") return "";
  return pathname.startsWith("/") ? pathname : `/${pathname}`;
}

export function buildPageMetadata(params: {
  locale: Locale;
  pathname: string;
  title: string;
  description: string;
  image?: string;
  noIndex?: boolean;
  type?: "website" | "article";
}): Metadata {
  const suffix = normalizePathname(params.pathname);
  const localizedPath = `/${params.locale}${suffix}`;
  const canonicalUrl = buildAbsoluteUrl(localizedPath);
  const imageUrl = buildAbsoluteUrl(params.image || DEFAULT_OG_IMAGE);
  const siteName = params.locale === "ar" ? "سِـر للمجوهرات" : "Ser Accessories";

  const languageAlternates = Object.fromEntries(
    routing.locales.map((l) => [l, buildAbsoluteUrl(`/${l}${suffix}`)]),
  );

  return {
    title: params.title,
    description: params.description,
    alternates: {
      canonical: canonicalUrl,
      languages: {
        ...languageAlternates,
        "x-default": buildAbsoluteUrl(`/${routing.defaultLocale}${suffix}`),
      },
    },
    openGraph: {
      title: params.title,
      description: params.description,
      url: canonicalUrl,
      siteName,
      locale: params.locale === "ar" ? "ar_EG" : "en_US",
      alternateLocale: params.locale === "ar" ? ["en_US"] : ["ar_EG"],
      type: params.type ?? "website",
      images: [
        {
          url: imageUrl,
          alt: params.title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: params.title,
      description: params.description,
      images: [imageUrl],
    },
    ...(params.noIndex
      ? {
          robots: {
            index: false,
            follow: false,
            googleBot: {
              index: false,
              follow: false,
            },
          },
        }
      : {}),
  };
}

export function buildProductJsonLd(
  product: Product,
  locale: Locale,
): Record<string, unknown> {
  const name = localize(product.name, locale);
  const description = localize(product.description, locale);
  const url = buildAbsoluteUrl(`/${locale}/product/${product.slug}`);
  const images =
    product.images.length > 0
      ? product.images.map((img) =>
          img.startsWith("http://") || img.startsWith("https://")
            ? img
            : buildAbsoluteUrl(img),
        )
      : [buildAbsoluteUrl(DEFAULT_OG_IMAGE)];

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description,
    sku: product.slug,
    image: images,
    brand: {
      "@type": "Brand",
      name: "Ser Accessories",
    },
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "EGP",
      price: product.price,
      availability:
        product.stock > 0
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };
}
