import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { NewsletterForm } from "./NewsletterForm";

export function Footer() {
  const t = useTranslations();
  const year = new Date().getFullYear();

  const columns = [
    {
      title: t("Footer.shop"),
      links: [
        { label: t("Nav.rings"), href: "/shop/rings" },
        { label: t("Nav.bracelets"), href: "/shop/bracelets" },
        { label: t("Nav.custom"), href: "/product/lens-photo-bracelet" },
      ],
    },
    {
      title: t("Footer.support"),
      links: [
        { label: t("Footer.trackOrder"), href: "/track" },
        { label: t("Footer.contact"), href: "#" },
        { label: t("Footer.shipping"), href: "#" },
        { label: t("Footer.returns"), href: "#" },
        { label: t("Footer.faq"), href: "#" },
      ],
    },
  ];

  return (
    <footer className="mt-24 border-t border-gold/30 bg-charcoal">
      <NewsletterForm />
      <div className="gold-line" />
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
            <span className="font-heading text-product font-semibold text-gold ltr:tracking-[0.06em] ltr:uppercase rtl:font-bold">
              {t("Brand.name")}
            </span>
          </Link>
          <p className="text-cream/85">{t("Footer.aboutText")}</p>
        </div>

        {columns.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="mb-5 type-eyebrow text-gold">{column.title}</h2>
            <ul className="space-y-3">
              {column.links.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="inline-flex min-h-11 items-center text-cream/85 transition-colors duration-300 hover:text-gold-light"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="gold-line" />
      <p className="px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-center text-small text-cream/75">
        {t("Footer.rights", { year })}
      </p>
    </footer>
  );
}
