import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductDetails } from "@/components/product/ProductDetails";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getProductBySlug, getRelatedProducts } from "@/lib/data/products";
import { localize } from "@/lib/format";
import { buildPageMetadata, buildProductJsonLd } from "@/lib/seo";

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

export default async function ProductPage({ params }: { params: Promise<Params> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale as Locale);

  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [t, related] = await Promise.all([
    getTranslations("Product"),
    getRelatedProducts(product, 4),
  ]);
  const categoryHref = product.category === "ring" ? "/shop/rings" : "/shop/bracelets";
  const categoryLabel = (await getTranslations("Categories"))(product.category);
  const jsonLd = buildProductJsonLd(product, locale as Locale);

  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-28 sm:px-6 lg:py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <nav aria-label={t("breadcrumb")} className="mb-8 text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href="/" className="transition-colors hover:text-gold">
              {t("home")}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link href={categoryHref} className="transition-colors hover:text-gold">
              {categoryLabel}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-cream/80">
            {localize(product.name, locale)}
          </li>
        </ol>
      </nav>

      <ProductDetails product={product} />

      <section className="mt-24" aria-labelledby="related-title">
        <h2 id="related-title" className="mb-2 text-2xl text-gold">
          {t("related")}
        </h2>
        <div className="mb-8 gold-line opacity-60" />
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
