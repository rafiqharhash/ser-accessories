import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { buildPageMetadata } from "@/server/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Meta" });
  return buildPageMetadata({
    locale: locale as Locale,
    pathname: "/admin",
    title: t("admin.title"),
    description: t("admin.description"),
    noIndex: true,
  });
}

export default function AdminRootLayout({ children }: { children: ReactNode }) {
  return children;
}
