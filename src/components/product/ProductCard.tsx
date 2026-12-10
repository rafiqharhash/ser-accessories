import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { discountPercent, localize } from "@/lib/format";
import { isApiMediaUrl } from "@/lib/image";
import type { Product } from "@/types/product";
import { Price } from "./Price";

export interface ProductCardProps {
  product: Product;
  /** Set true for above-the-fold cards. */
  priority?: boolean;
}

export function ProductCard({ product, priority }: ProductCardProps) {
  const t = useTranslations("Card");
  const locale = useLocale();
  const name = localize(product.name, locale);
  const [primary, secondary] = product.images;
  const percent = discountPercent(product.price, product.compareAtPrice);
  const soldOut = product.stock <= 0;

  return (
    <article className="group relative h-full">
      <Link
        href={`/product/${product.slug}`}
        aria-label={t("viewProduct", { name })}
        className="block h-full border border-gold/20 bg-charcoal transition-all duration-500 ease-out hover:-translate-y-1 hover:border-gold hover:shadow-[0_14px_44px_-18px_var(--color-gold)] focus-visible:border-gold"
      >
        <div className="relative aspect-square overflow-hidden bg-ink">
          <Image
            src={primary}
            alt={name}
            fill
            priority={priority}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            unoptimized={isApiMediaUrl(primary)}
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className={`object-cover transition-all duration-700 ${
              secondary
                ? "group-hover:opacity-0 group-focus-visible:opacity-0"
                : "group-hover:scale-105"
            } ${soldOut ? "grayscale" : ""}`}
          />
          {secondary && (
            <Image
              src={secondary}
              alt=""
              fill
              loading="lazy"
              unoptimized={isApiMediaUrl(secondary)}
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
              className="object-cover opacity-0 transition-opacity duration-700 group-hover:opacity-100 group-focus-visible:opacity-100"
            />
          )}
          <div className="absolute start-3 top-3 flex flex-col items-start gap-2">
            {soldOut && (
              <Badge variant="danger" className="bg-ink/80">
                {t("outOfStock")}
              </Badge>
            )}
            {!soldOut && percent > 0 && (
              <Badge variant="gold">{t("discount", { percent })}</Badge>
            )}
            {product.isCustomizable && (
              <Badge variant="outline" className="bg-ink/80">
                {t("customizable")}
              </Badge>
            )}
          </div>
        </div>
        <div className="space-y-1.5 p-3 sm:space-y-2 sm:p-4">
          <h3 className="text-product leading-snug font-semibold break-words text-cream transition-colors duration-300 group-hover:text-gold rtl:font-bold">
            {name}
          </h3>
          <Price price={product.price} compareAtPrice={product.compareAtPrice} />
        </div>
      </Link>
    </article>
  );
}

export function ProductCardSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse border border-gold/15 bg-charcoal">
      <div className="aspect-square bg-cream/5" />
      <div className="space-y-3 p-4">
        <div className="h-4 w-3/4 bg-cream/10" />
        <div className="h-4 w-1/3 bg-gold/20" />
      </div>
    </div>
  );
}
