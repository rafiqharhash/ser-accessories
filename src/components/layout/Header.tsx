import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CartButton } from "@/components/cart/CartButton";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { MobileNav } from "./MobileNav";
import { navItems } from "./nav-items";

export function Header() {
  const t = useTranslations();

  return (
    <header className="sticky top-0 z-40 border-b border-gold/30 bg-ink/90 backdrop-blur">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-4 px-4 sm:gap-6 sm:px-6">
        <Link href="/" className="flex min-h-11 items-center gap-3">
          <Image
            src="/logo.png"
            alt={t("Brand.logoAlt")}
            width={44}
            height={44}
            priority
            fetchPriority="high"
            className="size-11 object-contain"
          />
          <span className="hidden font-heading text-product font-semibold text-gold sm:inline ltr:tracking-[0.06em] ltr:uppercase rtl:font-bold">
            {t("Brand.name")}
          </span>
        </Link>

        <nav aria-label={t("Nav.primary")} className="hidden md:block">
          <ul className="flex items-center gap-10">
            {navItems.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href}
                  className="group relative py-2 font-heading text-small font-semibold text-cream/95 transition-colors duration-300 hover:text-gold ltr:tracking-[0.06em] ltr:uppercase rtl:font-bold"
                >
                  {t(`Nav.${item.key}`)}
                  <span className="absolute inset-x-0 bottom-0 h-px origin-center scale-x-0 bg-gold transition-transform duration-300 group-hover:scale-x-100" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-2 sm:gap-4">
          <LanguageSwitcher className="hidden md:flex" />
          <CartButton />
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
