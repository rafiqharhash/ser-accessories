import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function CategoryTiles() {
  const t = useTranslations("Home.categories");

  const tiles = [
    {
      key: "rings",
      href: "/shop/rings",
      image: "/products/halo-solitaire-ring-1.svg",
      title: t("rings"),
      text: t("ringsText"),
    },
    {
      key: "bracelets",
      href: "/shop/bracelets",
      image: "/products/lens-photo-bracelet-1.svg",
      title: t("bracelets"),
      text: t("braceletsText"),
    },
  ];

  return (
    <section className="mx-auto max-w-6xl px-6 py-24" aria-labelledby="categories-title">
      <div className="mb-12 text-center">
        <h2 id="categories-title" className="mb-3 text-section font-bold text-gold">
          {t("title")}
        </h2>
        <p className="text-cream/85">{t("subtitle")}</p>
      </div>
      <ul className="grid gap-6 md:grid-cols-2">
        {tiles.map((tile) => (
          <li key={tile.key}>
            <Link
              href={tile.href}
              className="group relative block aspect-[4/3] overflow-hidden border border-gold/30 transition-all duration-500 hover:border-gold hover:shadow-[0_16px_50px_-20px_var(--color-gold)]"
            >
              <Image
                src={tile.image}
                alt=""
                fill
                loading="lazy"
                sizes="(min-width: 768px) 50vw, 100vw"
                className="object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-linear-to-t from-ink via-ink/40 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
                <h3 className="mb-2 text-2xl font-bold text-gold-light sm:text-3xl">
                  {tile.title}
                </h3>
                <p className="mb-4 max-w-sm text-cream/90">{tile.text}</p>
                <span className="inline-flex items-center gap-2 type-eyebrow text-gold">
                  {t("explore")}
                  <span
                    aria-hidden="true"
                    className="transition-transform duration-300 group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1"
                  >
                    →
                  </span>
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
