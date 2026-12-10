import { setRequestLocale } from "next-intl/server";
import { use, type ReactNode } from "react";
import { AnnouncementBar } from "@/components/layout/AnnouncementBar";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import { StoreWhatsAppButton } from "@/components/layout/StoreWhatsAppButton";
import { hasLocale } from "next-intl";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";

export default function StoreLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = use(params);
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <div className="flex min-h-dvh flex-col">
      <AnnouncementBar locale={locale} />
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <StoreWhatsAppButton />
    </div>
  );
}
