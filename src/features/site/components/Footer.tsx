import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CATEGORY_SLUGS } from "@/shared/catalog";
import { Wordmark } from "@/components/ui";

export interface FooterProps {
  contact?: { whatsappNumber?: string; contactEmail?: string };
}

export function Footer({ contact }: FooterProps) {
  const t = useTranslations();
  const year = new Date().getFullYear();
  const whatsapp = contact?.whatsappNumber?.replace(/\D/g, "");

  const shopLinks = [
    { label: t("Nav.shopAll"), href: "/shop" },
    { label: t("Nav.bags"), href: `/shop/${CATEGORY_SLUGS.bag}` },
    { label: t("Nav.wallets"), href: `/shop/${CATEGORY_SLUGS.wallet}` },
    { label: t("Nav.accessories"), href: `/shop/${CATEGORY_SLUGS.accessory}` },
  ];
  const supportLinks = [
    { label: t("Footer.trackOrder"), href: "/track" },
    { label: t("Footer.faq"), href: "/#faq" },
    { label: t("Nav.account"), href: "/account" },
  ];

  return (
    <footer className="border-t border-espresso/10">
      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-16 md:grid-cols-[1.5fr_1fr_1fr] md:px-8">
        <div className="max-w-sm space-y-4">
          <Link href="/" aria-label={t("Brand.name")} className="inline-flex rounded-lg">
            <Wordmark className="text-3xl leading-9" />
          </Link>
          <p className="text-small text-umber">{t("Footer.aboutText")}</p>
          {(whatsapp || contact?.contactEmail) && (
            <div className="flex flex-col gap-2 text-small">
              {whatsapp && (
                <a
                  href={`https://wa.me/${whatsapp}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline-offset-4 hover:text-gold-deep hover:underline"
                >
                  {t("Footer.contact")}: WhatsApp
                </a>
              )}
              {contact?.contactEmail && (
                <a
                  href={`mailto:${contact.contactEmail}`}
                  dir="ltr"
                  className="self-start underline-offset-4 hover:text-gold-deep hover:underline"
                >
                  {contact.contactEmail}
                </a>
              )}
            </div>
          )}
        </div>

        {[
          { title: t("Footer.shop"), links: shopLinks },
          { title: t("Footer.support"), links: supportLinks },
        ].map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <h2 className="mb-4 type-eyebrow">{column.title}</h2>
            <ul className="space-y-3 text-small">
              {column.links.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-espresso/85 underline-offset-4 transition-colors duration-300 hover:text-gold-deep hover:underline"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <p className="border-t border-espresso/10 px-6 py-6 text-center text-small text-umber">
        {t("Footer.rights", { year })}
      </p>
    </footer>
  );
}
