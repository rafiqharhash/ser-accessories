import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { discountPercent, localize } from "@/shared/utils/format";
import { isApiMediaUrl } from "@/shared/utils/image";
import type { Product } from "@/shared/types/product";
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
        className="flex h-full flex-col gap-4 rounded-2xl"
      >
        <div className="tilt-media relative aspect-[4/5] overflow-hidden rounded-2xl bg-sunken">
          <Image
            src={primary}
            alt={name}
            fill
            priority={priority}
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
              unoptimized={isApiMediaUrl(secondary)}
              sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
              className="object-cover opacity-0 transition-opacity duration-700 group-hover:opacity-100 group-focus-visible:opacity-100"
            />
          )}
          <div className="absolute start-3 top-3 flex flex-col items-start gap-2">
            {soldOut && (
              <Badge variant="danger" className="bg-canvas/80">
                {t("outOfStock")}
              </Badge>
            )}
            {!soldOut && percent > 0 && (
              <Badge variant="gold">{t("discount", { percent })}</Badge>
            )}
            {product.isCustomizable && (
              <Badge variant="outline" className="bg-canvas/80">
                {t("customizable")}
              </Badge>
            )}
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <h3 className="text-product break-words text-espresso transition-colors duration-300 group-hover:text-gold-deep">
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
    <div aria-hidden="true" className="flex animate-pulse flex-col gap-4">
      <div className="aspect-[4/5] rounded-2xl bg-sunken" />
      <div className="space-y-2">
        <div className="h-6 w-3/4 rounded bg-sunken" />
        <div className="h-4 w-1/3 rounded bg-sunken" />
      </div>
    </div>
  );
}
