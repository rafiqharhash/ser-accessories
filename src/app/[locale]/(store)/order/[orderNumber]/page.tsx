import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { OrderConfirmationClient } from "@/features/orders/components/OrderConfirmationClient";
import { buttonStyles, Card, CardBody, CardHeader, CardTitle } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getPublicSettings } from "@/server/modules/settings/queries";
import { getPublicOrderByNumberAndToken } from "@/server/modules/orders/service";
import { buildPageMetadata } from "@/server/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; orderNumber: string }>;
}): Promise<Metadata> {
  const { locale, orderNumber } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "Meta" });
  return buildPageMetadata({
    locale: locale as Locale,
    pathname: `/order/${orderNumber}`,
    title: t("order.title"),
    description: t("order.description"),
    noIndex: true,
  });
}

export default async function OrderConfirmationPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string; orderNumber: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { locale, orderNumber } = await params;
  const { token } = await searchParams;
  setRequestLocale(locale as Locale);

  const [t, order, settings] = await Promise.all([
    getTranslations("Order"),
    getPublicOrderByNumberAndToken(orderNumber, token),
    getPublicSettings(),
  ]);

  if (!order) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <Card>
          <CardHeader>
            <CardTitle>{t("invalidTitle")}</CardTitle>
          </CardHeader>
          <CardBody className="space-y-6 pb-8">
            <p className="text-espresso/75">{t("invalidText")}</p>
            <Link href="/track" className={buttonStyles("primary", "lg")}>
              {t("trackCta")}
            </Link>
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <OrderConfirmationClient
      initialOrder={order}
      token={token}
      whatsappNumber={settings?.whatsappNumber}
    />
  );
}
