import Image from "next/image";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { PublicBannerDTO } from "@/server/modules/banners/queries";
import { localize } from "@/shared/utils/format";
import { isApiMediaUrl } from "@/shared/utils/image";

/** Admin-managed promotions (Admin › Banners). Renders nothing when there are none. */
export function PromoBanners({ banners }: { banners: PublicBannerDTO[] }) {
  const locale = useLocale();
  if (banners.length === 0) return null;

  return (
    <section className="mx-auto max-w-6xl px-6 pb-24 md:px-8">
      <ul className={banners.length === 1 ? "grid" : "grid gap-8 md:grid-cols-2"}>
        {banners.map((banner) => {
          const title = localize(banner.title, locale);
          const subtitle = localize(banner.subtitle, locale);
          const href = banner.link || "/shop";
          const isExternal = /^https?:\/\//i.test(href);

          const content = (
            <>
              <div className="tilt-media relative aspect-[16/7] overflow-hidden rounded-2xl bg-sunken">
                <Image
                  src={banner.image}
                  alt=""
                  fill
                  unoptimized={isApiMediaUrl(banner.image)}
                  sizes={
                    banners.length === 1 ? "100vw" : "(min-width: 768px) 50vw, 100vw"
                  }
                  className="object-cover"
                />
              </div>
              <div className="flex flex-col gap-1 pt-4">
                <h2 className="text-3xl transition-colors duration-300 group-hover:text-gold-deep">
                  {title}
                </h2>
                {subtitle && <p className="text-umber">{subtitle}</p>}
              </div>
            </>
          );

          return (
            <li key={banner.id} className="reveal">
              {isExternal ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block rounded-2xl"
                >
                  {content}
                </a>
              ) : (
                <Link href={href} className="group block rounded-2xl">
                  {content}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
