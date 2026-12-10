"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { navItems } from "./nav-items";

/** Hamburger button + slide-down panel, visible below `md`. */
export function MobileNav() {
  const t = useTranslations("Nav");
  const [open, setOpen] = useState(false);

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-nav"
        aria-label={open ? t("closeMenu") : t("menu")}
        onClick={() => setOpen((value) => !value)}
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
        >
          {open ? (
            <path d="m5 5 14 14M19 5 5 19" />
          ) : (
            <path d="M4 7h16M4 12h16M4 17h16" />
          )}
        </svg>
      </button>

      <nav
        id="mobile-nav"
        aria-label={t("primary")}
        className={cn(
          "absolute inset-x-0 top-full border-b border-gold/30 bg-ink/95 backdrop-blur",
          open ? "block animate-fade-in" : "hidden",
        )}
      >
        <ul className="mx-auto flex max-w-6xl flex-col px-6 py-4">
          {navItems.map((item) => (
            <li key={item.key} className="border-b border-gold/10 last:border-0">
              <Link
                href={item.href}
                onClick={() => setOpen(false)}
                className="block py-3 font-heading text-body font-semibold text-cream transition-colors duration-300 hover:text-gold ltr:tracking-[0.05em] ltr:uppercase rtl:font-bold"
              >
                {t(item.key)}
              </Link>
            </li>
          ))}
          <li className="pt-3">
            <LanguageSwitcher className="-ms-2" />
          </li>
        </ul>
      </nav>
    </div>
  );
}
