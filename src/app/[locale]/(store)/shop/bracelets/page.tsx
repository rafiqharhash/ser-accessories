import { setRequestLocale } from "next-intl/server";
import { ShopView } from "@/components/shop/ShopView";
import type { Locale } from "@/i18n/routing";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return <ShopView category="bracelet" />;
}
