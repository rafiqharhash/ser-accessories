import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { CartDrawer } from "@/features/cart/components/CartDrawer";
import { CartProvider } from "@/features/cart/components/CartProvider";
import { ToastProvider } from "@/components/ui";
import { fontVariables } from "@/styles/fonts";
import { buildAbsoluteUrl, DEFAULT_OG_IMAGE, getSiteUrl } from "@/server/seo";
import { getDirection, routing } from "@/i18n/routing";
import "@/app/globals.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale: requested } = await params;
  const locale = hasLocale(routing.locales, requested)
    ? requested
    : routing.defaultLocale;
  const t = await getTranslations({ locale, namespace: "Meta" });

  return {
    title: {
      default: t("title"),
      template: `%s | ${t("brand")}`,
    },
    description: t("description"),
    metadataBase: getSiteUrl(),
    alternates: {
      canonical: buildAbsoluteUrl(`/${locale}`),
      languages: {
        ...Object.fromEntries(routing.locales.map((l) => [l, buildAbsoluteUrl(`/${l}`)])),
        "x-default": buildAbsoluteUrl(`/${routing.defaultLocale}`),
      },
    },
    openGraph: {
      title: t("title"),
      description: t("description"),
      siteName: t("brand"),
      locale: locale === "ar" ? "ar_EG" : "en_US",
      type: "website",
      images: [{ url: buildAbsoluteUrl(DEFAULT_OG_IMAGE), alt: t("title") }],
    },
    twitter: {
      card: "summary_large_image",
      title: t("title"),
      description: t("description"),
      images: [buildAbsoluteUrl(DEFAULT_OG_IMAGE)],
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale} dir={getDirection(locale)} className={fontVariables}>
      <body>
        <NextIntlClientProvider>
          <ToastProvider>
            <CartProvider>
              {children}
              <CartDrawer />
            </CartProvider>
          </ToastProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
