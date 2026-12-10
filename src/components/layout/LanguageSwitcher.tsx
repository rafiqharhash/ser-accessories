"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { cn } from "@/lib/cn";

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
            {index > 0 && <span aria-hidden="true" className="h-3 w-px bg-gold/40" />}
            <button
              type="button"
              lang={target}
              disabled={active}
              aria-current={active ? "true" : undefined}
              aria-label={t("switchTo", { language: t(target) })}
              onClick={() => router.replace(pathname, { locale: target })}
              className={cn(
                "inline-flex min-h-11 min-w-11 items-center justify-center px-3 py-2 transition-colors duration-300",
                active ? "text-gold" : "text-cream/70 hover:text-gold-light",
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
