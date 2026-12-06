import { getTranslations, setRequestLocale } from "next-intl/server";
import { PublicOrderView } from "@/components/order/PublicOrderView";
import { buttonStyles, Card, CardBody, CardHeader, CardTitle } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getPublicSettings } from "@/lib/data/settings";
import { formatPrice } from "@/lib/format";
import { getPublicOrderByNumberAndToken } from "@/lib/orders/service";

export const dynamic = "force-dynamic";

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
            <p className="text-cream/75">{t("invalidText")}</p>
            <Link href="/track" className={buttonStyles("primary", "lg")}>
              {t("trackCta")}
            </Link>
          </CardBody>
        </Card>
      </div>
    );
  }

  const whatsappDigits = settings?.whatsappNumber.replace(/\D/g, "");
  const whatsappMessage = t("whatsappMessage", {
    orderNumber: order.orderNumber,
    total: formatPrice(order.total, locale),
  });
  const whatsappUrl = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(whatsappMessage)}`
    : null;

  return (
    <div className="mx-auto max-w-3xl px-6 py-14">
      <header className="mb-10 space-y-4 border border-gold/30 bg-charcoal p-6 sm:p-8">
        <p className="text-sm tracking-[0.3em] text-gold">{t("eyebrow")}</p>
        <h1 className="text-3xl sm:text-4xl">
          {t("title", { name: order.customerName })}
        </h1>
        <p className="text-cream/85">
          {t("subtitle", { orderNumber: order.orderNumber })}
        </p>
        <p className="text-sm text-gold-light">{t("verificationNotice")}</p>

        <div className="flex flex-wrap gap-3 pt-2">
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonStyles("primary", "lg")}
            >
              {t("whatsappCta")}
            </a>
          )}
          <Link href="/track" className={buttonStyles("outline", "lg")}>
            {t("trackCta")}
          </Link>
          <Link href="/shop" className={buttonStyles("ghost", "lg")}>
            {t("continueShopping")}
          </Link>
        </div>
      </header>

      <PublicOrderView order={order} />
    </div>
  );
}
