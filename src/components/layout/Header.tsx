import Image from "next/image";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { MobileNav } from "./MobileNav";
import { navItems } from "./nav-items";

export function Header() {
  const t = useTranslations();

  return (
    <header className="sticky top-0 z-40 border-b border-gold/30 bg-ink/90 backdrop-blur">
      <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-6 px-6">
        <Link href="/" className="flex items-center gap-3">
          <Image
            src="/logo.png"
            alt={t("Brand.logoAlt")}
            width={44}
            height={44}
            priority
            className="size-11 object-contain"
          />
          <span className="hidden font-heading text-lg tracking-widest text-gold sm:inline">
            {t("Brand.name")}
          </span>
        </Link>

        <nav aria-label={t("Nav.primary")} className="hidden md:block">
          <ul className="flex items-center gap-10">
            {navItems.map((item) => (
              <li key={item.key}>
                <Link
                  href={item.href}
                  className="group relative py-2 font-heading text-sm tracking-widest text-cream/90 transition-colors duration-300 hover:text-gold"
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
          {/* Cart placeholder: becomes a real link/drawer in a later phase */}
          <button
            type="button"
            aria-label={t("Header.cart")}
            className="flex size-10 items-center justify-center text-gold transition-colors duration-300 hover:text-gold-light"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M5 8h14l-1 12H6L5 8Z" />
              <path d="M9 8V6a3 3 0 0 1 6 0v2" />
            </svg>
          </button>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
