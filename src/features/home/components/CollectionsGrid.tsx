import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { categoryHref } from "@/shared/catalog";
import type { ProductCategory } from "@/shared/types/product";
import { formatPrice } from "@/shared/utils/format";
import { isApiMediaUrl } from "@/shared/utils/image";

export interface CollectionSummary {
  category: ProductCategory;
  /** Lowest active price in the category, if any product exists. */
  fromPrice?: number;
  image?: string;
}

export function CollectionsGrid({ collections }: { collections: CollectionSummary[] }) {
  const t = useTranslations("Home.collections");
  const locale = useLocale();

  return (
    <section className="mx-auto flex max-w-6xl flex-col gap-12 px-6 pb-24 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-3">
          <p className="type-eyebrow">{t("eyebrow")}</p>
          <h2 className="reveal text-section">{t("title")}</h2>
        </div>
        <Link
          href="/shop"
          className="inline-flex min-h-11 items-center font-medium underline-offset-4 hover:text-gold-deep hover:underline"
        >
          {t("viewAll")}
        </Link>
      </div>
      <ul className="grid gap-8 md:grid-cols-3">
        {collections.map(({ category, fromPrice, image }) => (
          <li key={category} className="reveal">
            <Link
              href={categoryHref(category)}
              className="group flex flex-col gap-4 rounded-2xl"
            >
              <div className="tilt-media relative aspect-[4/5] overflow-hidden rounded-2xl bg-sunken">
                {image && (
                  <Image
                    src={image}
                    alt=""
                    fill
                    unoptimized={isApiMediaUrl(image)}
                    sizes="(min-width: 768px) 33vw, 100vw"
                    className="object-cover"
                  />
                )}
              </div>
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="text-3xl transition-colors duration-300 group-hover:text-gold-deep">
                  {t(category)}
                </h3>
                <span className="text-small text-umber">
                  {fromPrice !== undefined
                    ? t("from", { price: formatPrice(fromPrice, locale) })
                    : t("empty")}
                </span>
              </div>
              <p className="text-small text-umber">{t(`${category}Text`)}</p>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
