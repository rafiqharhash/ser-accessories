import { getTranslations } from "next-intl/server";
import { ProductCard } from "@/components/product/ProductCard";
import { buttonStyles } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { getFeaturedProducts } from "@/lib/data/products";

export async function FeaturedProducts() {
  const [t, products] = await Promise.all([
    getTranslations("Home.featured"),
    getFeaturedProducts(4),
  ]);

  return (
    <section className="mx-auto max-w-6xl px-6 pb-24" aria-labelledby="featured-title">
      <div className="mb-12 text-center">
        <h2 id="featured-title" className="mb-3 text-section font-bold text-gold">
          {t("title")}
        </h2>
        <p className="text-cream/85">{t("subtitle")}</p>
      </div>
      <ul className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
        {products.map((product) => (
          <li key={product.id}>
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
      <div className="mt-12 text-center">
        <Link href="/shop" className={buttonStyles("outline", "md")}>
          {t("viewAll")}
        </Link>
      </div>
    </section>
  );
}
