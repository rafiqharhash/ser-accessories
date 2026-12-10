import { useTranslations } from "next-intl";
import { ProductCard } from "@/features/product/components/ProductCard";
import { Link } from "@/i18n/navigation";
import type { Product } from "@/shared/types/product";

export function FeaturedProducts({ products }: { products: Product[] }) {
  const t = useTranslations("Home.featured");
  if (products.length === 0) return null;

  return (
    <section
      className="mx-auto max-w-6xl px-6 pb-24 md:px-8"
      aria-labelledby="featured-title"
    >
      <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-3">
          <h2 id="featured-title" className="reveal text-section">
            {t("title")}
          </h2>
          <p className="text-umber">{t("subtitle")}</p>
        </div>
        <Link
          href="/shop"
          className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:text-gold-deep hover:underline"
        >
          {t("viewAll")}
        </Link>
      </div>
      <ul className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {products.map((product) => (
          <li key={product.id} className="reveal">
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </section>
  );
}
