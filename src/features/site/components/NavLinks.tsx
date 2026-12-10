"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/shared/utils/cn";
import { navItems } from "./nav-items";

/** Desktop links; the current section is marked for screen readers and visually. */
export function NavLinks() {
  const t = useTranslations("Nav");
  const pathname = usePathname();

  return (
    <ul className="flex items-center gap-6">
      {navItems.map((item) => {
        const current = !item.href.includes("#") && pathname.startsWith(item.href);
        return (
          <li key={item.key}>
            <Link
              href={item.href}
              aria-current={current ? "page" : undefined}
              className={cn(
                "relative rounded py-2 text-small font-medium transition-colors duration-300 hover:text-gold-deep",
                "after:absolute after:inset-x-0 after:bottom-1 after:h-px after:origin-center after:bg-gold after:transition-transform after:duration-300 after:ease-[cubic-bezier(0.22,1,0.36,1)]",
                current
                  ? "text-espresso after:scale-x-100"
                  : "text-espresso/80 after:scale-x-0 hover:after:scale-x-100",
              )}
            >
              {t(item.key)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
