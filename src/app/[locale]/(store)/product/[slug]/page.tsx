import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { categoryHref } from "@/shared/catalog";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ProductCard } from "@/features/product/components/ProductCard";
import { ProductDetails } from "@/features/product/components/ProductDetails";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getProductBySlug, getRelatedProducts } from "@/server/modules/catalog/queries";
import { localize } from "@/shared/utils/format";
import { buildPageMetadata, buildProductJsonLd } from "@/server/seo";

export const dynamic = "force-dynamic";

type Params = { locale: string; slug: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    const t = await getTranslations({ locale: locale as Locale, namespace: "Meta" });
    return buildPageMetadata({
      locale: locale as Locale,
      pathname: `/product/${slug}`,
      title: t("title"),
      description: t("description"),
      noIndex: true,
    });
  }

  return buildPageMetadata({
    locale: locale as Locale,
    pathname: `/product/${product.slug}`,
    title: localize(product.name, locale),
    description: localize(product.description, locale),
    image: product.images[0],
  });
}

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<Params>;
  searchParams: Promise<{ color?: string; initials?: string }>;
}) {
  const { locale, slug } = await params;
  const { color, initials } = await searchParams;
  setRequestLocale(locale as Locale);

  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [t, related] = await Promise.all([
    getTranslations("Product"),
    getRelatedProducts(product, 4),
  ]);
  const categoryLink = categoryHref(product.category);
  const categoryLabel = (await getTranslations("Categories"))(product.category);
  const jsonLd = buildProductJsonLd(product, locale as Locale);

  return (
    <div className="mx-auto max-w-6xl px-6 pt-12 pb-24 md:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <nav aria-label={t("breadcrumb")} className="mb-8 text-sm text-umber">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="transition-colors hover:text-gold-deep">
              {t("home")}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href={categoryLink} className="transition-colors hover:text-gold-deep">
              {categoryLabel}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-espresso/80">
            {localize(product.name, locale)}
          </li>
        </ol>
      </nav>

      <ProductDetails
        product={product}
        preselect={{ color, initials: initials?.toUpperCase().replace(/[^A-Z]/g, "") }}
      />

      <section className="mt-24" aria-labelledby="related-title">
        <h2 id="related-title" className="reveal mb-8 text-section">
          {t("related")}
        </h2>
        <ul className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {related.map((item) => (
            <li key={item.id}>
              <ProductCard product={item} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
