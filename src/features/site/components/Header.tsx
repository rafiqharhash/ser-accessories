import { useTranslations } from "next-intl";
import { buttonStyles } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { CartButton } from "@/features/cart/components/CartButton";
import { AccountLink } from "./AccountLink";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { MobileNav } from "./MobileNav";
import { NavLinks } from "./NavLinks";
import { Wordmark } from "@/components/ui";

export interface HeaderProps {
  /** First name of the signed-in customer, if any. */
  customerName?: string;
}

/** Floating, translucent bar that sits just off the top edge. */
export function Header({ customerName }: HeaderProps) {
  const t = useTranslations();

  return (
    <div className="sticky top-3 z-40 px-3 sm:top-4 sm:px-6">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-2 focus:rounded-lg focus:bg-espresso focus:px-3 focus:py-2 focus:text-canvas"
      >
        {t("Common.skipToContent")}
      </a>
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 rounded-2xl border border-espresso/10 bg-canvas/85 py-2 ps-5 pe-2 shadow-[0_8px_32px_rgb(43_29_20/0.06)] backdrop-blur-md">
        <Link href="/" aria-label={t("Brand.name")} className="shrink-0 rounded-lg">
          <Wordmark />
        </Link>

        <nav aria-label={t("Nav.primary")} className="hidden lg:block">
          <NavLinks />
        </nav>

        <div className="flex items-center gap-1">
          <LanguageSwitcher className="hidden md:flex" />
          <AccountLink customerName={customerName} className="hidden sm:flex" />
          <CartButton />
          <span className="ms-2 hidden lg:block">
            <Link href="/#personalise" className={buttonStyles("primary", "sm")}>
              {t("Home.hero.cta")}
            </Link>
          </span>
          <MobileNav customerName={customerName} />
        </div>
      </header>
    </div>
  );
}
