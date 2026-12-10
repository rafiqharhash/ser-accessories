import Image from "next/image";
import { getLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getActiveBanners } from "@/lib/data/banners";
import { localize } from "@/lib/format";
import { isApiMediaUrl } from "@/lib/image";

export async function PromoBanners() {
  const [banners, locale] = await Promise.all([getActiveBanners(), getLocale()]);

  if (banners.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl px-6 pt-16">
      <div
        className={
          banners.length === 1 ? "grid grid-cols-1" : "grid gap-6 md:grid-cols-2"
        }
      >
        {banners.map((banner) => {
          const title = localize(banner.title, locale);
          const subtitle = localize(banner.subtitle, locale);
          const href = banner.link || "/shop";
          const isExternal = /^https?:\/\//i.test(href);

          const card = (
            <div className="group relative aspect-[16/7] overflow-hidden border border-gold/30 bg-charcoal transition-all duration-500 hover:border-gold hover:shadow-[0_16px_50px_-20px_var(--color-gold)]">
              <Image
                src={banner.image}
                alt={title}
                fill
                loading="lazy"
                unoptimized={isApiMediaUrl(banner.image)}
                sizes={banners.length === 1 ? "100vw" : "(min-width: 768px) 50vw, 100vw"}
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/45 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                <h2 className="text-2xl font-bold text-gold-light sm:text-3xl">
                  {title}
                </h2>
                {subtitle && (
                  <p className="mt-2 max-w-md text-body text-cream/90">{subtitle}</p>
                )}
              </div>
            </div>
          );

          if (isExternal) {
            return (
              <a key={banner.id} href={href} target="_blank" rel="noopener noreferrer">
                {card}
              </a>
            );
          }

          return (
            <Link key={banner.id} href={href}>
              {card}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
