"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useTranslations } from "next-intl";
import { buttonStyles } from "@/components/ui";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/shared/utils/cn";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { navItems } from "./nav-items";

/** Menu button that morphs into a close icon and opens a full height panel below `lg`. */
export function MobileNav({ customerName }: { customerName?: string }) {
  const t = useTranslations("Nav");
  const tHero = useTranslations("Home.hero");
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  // Close the menu when the route changes (adjusting state during render, not in an effect).
  const [lastPath, setLastPath] = useState(pathname);
  if (pathname !== lastPath) {
    setLastPath(pathname);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  // The panel is portalled to <body>: the floating header uses backdrop-filter, which would
  // otherwise trap a fixed child inside the header box.
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const links = [
    ...navItems.map((item) => ({ key: item.key, href: item.href, label: t(item.key) })),
    customerName
      ? { key: "account", href: "/account", label: t("account") }
      : { key: "signIn", href: "/account/sign-in", label: t("signIn") },
  ];

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-nav"
        aria-label={open ? t("closeMenu") : t("menu")}
        onClick={() => setOpen((value) => !value)}
        className="relative z-50 flex size-11 items-center justify-center rounded-lg text-espresso transition-colors duration-300 hover:bg-espresso/5"
      >
        <span aria-hidden="true" className="relative block h-3.5 w-5">
          <span
            className={cn(
              "absolute inset-x-0 top-0 h-[1.5px] rounded bg-current transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
              open && "translate-y-[6px] rotate-45",
            )}
          />
          <span
            className={cn(
              "absolute inset-x-0 bottom-0 h-[1.5px] rounded bg-current transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]",
              open && "-translate-y-[6px] -rotate-45",
            )}
          />
        </span>
      </button>

      {mounted &&
        createPortal(
          <nav
            id="mobile-nav"
            aria-label={t("primary")}
            hidden={!open}
            className="fixed inset-0 z-30 overflow-y-auto bg-canvas/95 pt-28 backdrop-blur-xl lg:hidden"
          >
            <ul className="mx-auto flex max-w-6xl flex-col px-6">
              {links.map((link, index) => (
                <li
                  key={link.key}
                  className="animate-fade-up border-b border-espresso/10"
                  style={{ animationDelay: `${Math.min(index * 60, 400)}ms` }}
                >
                  <Link
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className="block py-4 font-heading text-3xl text-espresso transition-colors duration-300 hover:text-gold-deep"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
              <li className="animate-fade-up pt-6" style={{ animationDelay: "400ms" }}>
                <Link
                  href="/#personalise"
                  onClick={() => setOpen(false)}
                  className={buttonStyles("primary", "lg", "w-full")}
                >
                  {tHero("cta")}
                </Link>
              </li>
              <li className="pt-6">
                <LanguageSwitcher className="-ms-2" />
              </li>
            </ul>
          </nav>,
          document.body,
        )}
    </div>
  );
}
