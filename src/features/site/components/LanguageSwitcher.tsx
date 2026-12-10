"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { cn } from "@/shared/utils/cn";

export function LanguageSwitcher({ className }: { className?: string }) {
  const t = useTranslations("Language");
  const tHeader = useTranslations("Header");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  return (
    <div
      role="group"
      aria-label={tHeader("language")}
      className={cn("flex items-center gap-1 text-sm", className)}
    >
      {routing.locales.map((target: Locale, index) => {
        const active = target === locale;
        return (
          <span key={target} className="flex items-center gap-1">
            {index > 0 && <span aria-hidden="true" className="h-3 w-px bg-espresso/20" />}
            <button
              type="button"
              lang={target}
              disabled={active}
              aria-current={active ? "true" : undefined}
              aria-label={t("switchTo", { language: t(target) })}
              onClick={() => router.replace(pathname, { locale: target })}
              className={cn(
                "min-h-11 rounded-lg px-2 text-small font-medium transition-colors duration-300",
                active ? "text-espresso" : "text-espresso/70 hover:text-gold-deep",
              )}
            >
              {t(target)}
            </button>
          </span>
        );
      })}
    </div>
  );
}
