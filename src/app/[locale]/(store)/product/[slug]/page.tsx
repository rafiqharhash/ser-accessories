import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ProductCard } from "@/components/product/ProductCard";
import { ProductDetails } from "@/components/product/ProductDetails";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { localize } from "@/lib/format";
import { getAllProducts, getProductBySlug, getRelatedProducts } from "@/lib/products";

type Params = { locale: string; slug: string };

export async function generateStaticParams() {
  const products = await getAllProducts();
  return routing.locales.flatMap((locale) =>
    products.map((product) => ({ locale, slug: product.slug })),
  );
}

export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return {};
  return {
    title: localize(product.name, locale),
    description: localize(product.description, locale),
    openGraph: { images: product.images.slice(0, 1) },
  };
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

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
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
