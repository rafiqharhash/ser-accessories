import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

const columns = [
  {
    title: "shop",
    links: ["rings", "bracelets", "custom"],
    ns: "Nav",
  },
  {
    title: "support",
    links: ["contact", "shipping", "returns", "faq"],
    ns: "Footer",
  },
] as const;

export function Footer() {
  const t = useTranslations();
  const year = new Date().getFullYear();

  return (
    <footer className="mt-24 border-t border-gold/30 bg-charcoal">
      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-16 md:grid-cols-[1.5fr_1fr_1fr]">
        <div className="max-w-sm">
          <Link href="/" className="mb-5 inline-flex items-center gap-3">
            <Image
              src="/logo.png"
              alt={t("Brand.logoAlt")}
              width={40}
              height={40}
              className="size-10 object-contain"
            />
            <span className="font-heading text-lg tracking-widest text-gold">
              {t("Brand.name")}
            </span>
          </Link>
          <p className="text-cream/70">{t("Footer.aboutText")}</p>
        </div>

        {columns.map((column) => (
          <nav key={column.title} aria-label={t(`Footer.${column.title}`)}>
            <h2 className="mb-5 text-sm tracking-widest text-gold">
              {t(`Footer.${column.title}`)}
            </h2>
            <ul className="space-y-3">
              {column.links.map((link) => (
                <li key={link}>
                  <a
                    href="#"
                    className="text-cream/70 transition-colors duration-300 hover:text-gold-light"
                  >
                    {t(`${column.ns}.${link}` as never)}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="gold-line" />
      <p className="px-6 py-6 text-center text-sm text-muted">
        {t("Footer.rights", { year })}
      </p>
    </footer>
  );
}
