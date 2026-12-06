"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AdminLogoutButton } from "@/components/admin/AdminLogoutButton";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { Badge, Drawer } from "@/components/ui";
import { Link, usePathname } from "@/i18n/navigation";
import type { AuthenticatedAdmin } from "@/lib/auth/admin-guard";
import { cn } from "@/lib/cn";

export interface AdminShellProps {
  admin: AuthenticatedAdmin;
  initialReviewCount: number;
  children: ReactNode;
}

const COMING_SOON_ITEMS = [
  "products",
  "shipping",
  "coupons",
  "banners",
  "settings",
  "staff",
] as const;

export function AdminShell({ admin, initialReviewCount, children }: AdminShellProps) {
  const t = useTranslations("Admin");
  const tNav = useTranslations("Admin.nav");
  const tBrand = useTranslations("Brand");
  const locale = useLocale();
  const pathname = usePathname();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [reviewCount, setReviewCount] = useState(initialReviewCount);

  // Poll awaiting-payment-review count every 45s (no websockets).
  useEffect(() => {
    let cancelled = false;
    async function refreshBadge() {
      try {
        const res = await fetch("/api/admin/stats/summary?badgeOnly=1", {
          cache: "no-store",
        });
        if (!res.ok) return;
        const json = (await res.json()) as {
          data?: { awaitingReviewCount?: number };
        };
        if (!cancelled && typeof json.data?.awaitingReviewCount === "number") {
          setReviewCount(json.data.awaitingReviewCount);
        }
      } catch {
        // Silent retry on next interval.
      }
    }

    const timer = window.setInterval(() => void refreshBadge(), 45_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, []);

  const isDashboard = pathname === "/admin";
  const isOrders = pathname === "/admin/orders" || pathname.startsWith("/admin/orders/");

  const formattedCount = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en").format(
    reviewCount,
  );

  function renderNav(onNavigate?: () => void) {
    return (
      <nav aria-label={tNav("sidebar")} className="flex flex-col gap-1.5">
        <Link
          href="/admin"
          onClick={onNavigate}
          aria-current={isDashboard ? "page" : undefined}
          className={cn(
            "flex items-center justify-between border px-4 py-2.5 font-heading text-sm transition-colors duration-300",
            isDashboard
              ? "border-gold bg-gold/15 text-gold-light"
              : "border-transparent text-cream/85 hover:border-gold/30 hover:text-gold",
          )}
        >
          <span>{tNav("dashboard")}</span>
        </Link>

        <Link
          href="/admin/orders"
          onClick={onNavigate}
          aria-current={isOrders ? "page" : undefined}
          className={cn(
            "flex items-center justify-between border px-4 py-2.5 font-heading text-sm transition-colors duration-300",
            isOrders
              ? "border-gold bg-gold/15 text-gold-light"
              : "border-transparent text-cream/85 hover:border-gold/30 hover:text-gold",
          )}
        >
          <span>{tNav("orders")}</span>
          {reviewCount > 0 && (
            <Badge variant="gold" className="px-2 py-0 text-[11px]">
              {formattedCount}
            </Badge>
          )}
        </Link>

        <div className="my-3 gold-line opacity-40" />

        {COMING_SOON_ITEMS.map((key) => (
          <div
            key={key}
            aria-disabled="true"
            className="flex cursor-not-allowed items-center justify-between px-4 py-2 text-sm text-muted/65"
          >
            <span>{tNav(key)}</span>
            <span className="border border-muted/30 px-2 py-0.5 text-[10px] tracking-wider">
              {tNav("soonBadge")}
            </span>
          </div>
        ))}
      </nav>
    );
  }

  return (
    <div className="flex min-h-dvh bg-ink text-cream print:block print:min-h-0 print:bg-white print:text-ink">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-e border-gold/25 bg-charcoal p-6 lg:flex print:hidden">
        <Link href="/admin" className="mb-8 flex items-center gap-3">
          <Image
            src="/logo.png"
            alt={tBrand("logoAlt")}
            width={36}
            height={36}
            className="size-9 object-contain"
          />
          <div>
            <p className="font-heading text-base tracking-widest text-gold">
              {tBrand("name")}
            </p>
            <p className="text-xs text-muted">{t("title")}</p>
          </div>
        </Link>

        <div className="flex-1">{renderNav()}</div>

        <div className="mt-6 border-t border-gold/20 pt-4">
          <Link href="/" className="text-xs text-muted transition-colors hover:text-gold">
            {t("backToStore")}
          </Link>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-gold/25 bg-ink/95 px-4 py-3 backdrop-blur sm:px-6 print:hidden">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label={tNav("menu")}
              className="flex size-10 items-center justify-center border border-gold/30 text-gold transition-colors hover:border-gold lg:hidden"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="size-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-cream">{admin.name}</span>
              <Badge variant="gold">{t(`roles.${admin.role}`)}</Badge>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            <AdminLogoutButton />
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 print:p-0">{children}</main>
      </div>

      {/* Mobile navigation drawer */}
      <Drawer
        side="start"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        title={t("title")}
        closeLabel={tNav("closeMenu")}
        footer={
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            className="text-sm text-muted transition-colors hover:text-gold"
          >
            {t("backToStore")}
          </Link>
        }
      >
        {renderNav(() => setMobileOpen(false))}
      </Drawer>
    </div>
  );
}
