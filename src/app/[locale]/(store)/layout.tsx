import type { ReactNode } from "react";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { AnnouncementBar } from "@/features/site/components/AnnouncementBar";
import { Footer } from "@/features/site/components/Footer";
import { Header } from "@/features/site/components/Header";
import { routing } from "@/i18n/routing";
import { getCurrentCustomer } from "@/server/auth/customer/session";
import {
  getPublicSettings,
  type PublicSettingsDTO,
} from "@/server/modules/settings/queries";
import { localize } from "@/shared/utils/format";

async function loadSettings(): Promise<PublicSettingsDTO | null> {
  try {
    return await getPublicSettings();
  } catch {
    // The storefront still renders (without the announcement) when the database is unreachable.
    return null;
  }
}

export default async function StoreLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [settings, customer] = await Promise.all([loadSettings(), getCurrentCustomer()]);
  const announcement = settings?.announcementBar
    ? localize(settings.announcementBar, locale).trim()
    : "";

  return (
    <div className="flex min-h-dvh flex-col">
      <AnnouncementBar message={announcement || undefined} />
      <Header customerName={customer?.name.split(" ")[0]} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <Footer
        contact={
          settings
            ? {
                whatsappNumber: settings.whatsappNumber,
                contactEmail: settings.contactEmail,
              }
            : undefined
        }
      />
    </div>
  );
}
