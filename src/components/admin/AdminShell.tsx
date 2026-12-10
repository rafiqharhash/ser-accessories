"use client";

import Image from "next/image";
import { useEffect, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AdminLogoutButton } from "@/components/admin/AdminLogoutButton";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { Badge, buttonStyles, Drawer } from "@/components/ui";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import type { AuthenticatedAdmin } from "@/lib/auth/admin-guard";
import { cn } from "@/lib/cn";

export interface AdminShellProps {
  admin: AuthenticatedAdmin;
  initialReviewCount: number;
  children: ReactNode;
}

const GENERAL_NAV = [
  { key: "dashboard", href: "/admin" },
  { key: "orders", href: "/admin/orders" },
  { key: "products", href: "/admin/products" },
  { key: "shipping", href: "/admin/shipping" },
  { key: "coupons", href: "/admin/coupons" },
  { key: "banners", href: "/admin/banners" },
] as const;

const OWNER_NAV = [
  { key: "settings", href: "/admin/settings" },
  { key: "staff", href: "/admin/team" },
] as const;

export function AdminShell({ admin, initialReviewCount, children }: AdminShellProps) {
  const t = useTranslations("Admin");
  const tNav = useTranslations("Admin.nav");
  const tBrand = useTranslations("Brand");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [reviewCount, setReviewCount] = useState(initialReviewCount);

  // Force staff accounts with temporary passwords onto /admin/account.
  useEffect(() => {
    if (
      admin.role === "staff" &&
      admin.mustChangePassword &&
      pathname !== "/admin/account"
    ) {
      router.replace("/admin/account");
    }
  }, [admin.role, admin.mustChangePassword, pathname, router]);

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

  const formattedCount = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en").format(
    reviewCount,
  );

  function isActivePath(href: string): boolean {
    if (href === "/admin") return pathname === "/admin";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  function renderNav(onNavigate?: () => void) {
    return (
      <nav aria-label={tNav("sidebar")} className="flex flex-col gap-1.5">
        {GENERAL_NAV.map((item) => {
          const active = isActivePath(item.href);
          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex items-center justify-between border px-4 py-2.5 font-heading text-base font-semibold transition-colors duration-300 rtl:font-bold",
                active
                  ? "border-gold bg-gold/15 text-gold-light"
                  : "border-transparent text-cream/85 hover:border-gold/30 hover:text-gold",
              )}
            >
              <span>{tNav(item.key)}</span>
              {item.key === "orders" && reviewCount > 0 && (
                <Badge variant="gold" className="px-2 py-0 text-small font-bold">
                  {formattedCount}
                </Badge>
              )}
            </Link>
          );
        })}

        {admin.role === "owner" && (
          <>
            <div className="my-2 gold-line opacity-40" />
            {OWNER_NAV.map((item) => {
              const active = isActivePath(item.href);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center justify-between border px-4 py-2.5 font-heading text-base font-semibold transition-colors duration-300 rtl:font-bold",
                    active
                      ? "border-gold bg-gold/15 text-gold-light"
                      : "border-transparent text-cream/85 hover:border-gold/30 hover:text-gold",
                  )}
                >
                  <span>{tNav(item.key)}</span>
                </Link>
              );
            })}
          </>
        )}

        <div className="my-2 gold-line opacity-40" />
        <Link
          href="/admin/account"
          onClick={onNavigate}
          aria-current={isActivePath("/admin/account") ? "page" : undefined}
          className={cn(
            "flex items-center justify-between border px-4 py-2.5 font-heading text-sm transition-colors duration-300",
            isActivePath("/admin/account")
              ? "border-gold bg-gold/15 text-gold-light"
              : "border-transparent text-cream/85 hover:border-gold/30 hover:text-gold",
          )}
        >
          <span>{tNav("account")}</span>
        </Link>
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
            <p className="font-heading text-product font-semibold text-gold ltr:tracking-[0.06em] ltr:uppercase rtl:font-bold">
              {tBrand("name")}
            </p>
            <p className="text-small text-muted">{t("title")}</p>
          </div>
        </Link>

        <div className="flex-1">{renderNav()}</div>

        <div className="mt-6 border-t border-gold/20 pt-4">
          <Link
            href="/"
            className="text-small text-muted transition-colors hover:text-gold"
          >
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

        {admin.mustChangePassword && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-400/50 bg-amber-400/10 px-4 py-3 text-sm text-amber-200 sm:px-6 print:hidden"
          >
            <p>{tNav("mustChangePasswordBanner")}</p>
            {pathname !== "/admin/account" && (
              <Link href="/admin/account" className={buttonStyles("outline", "sm")}>
                {tNav("mustChangePasswordCta")}
              </Link>
            )}
          </div>
        )}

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
