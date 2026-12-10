import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Badge, Card, CardBody, CardHeader, CardTitle } from "@/components/ui";
import { formatPrice, localize } from "@/shared/utils/format";
import { isApiMediaUrl } from "@/shared/utils/image";
import type { PublicOrderDTO } from "@/server/modules/orders/service";
import { OrderTimeline } from "./OrderTimeline";

export function PublicOrderView({ order }: { order: PublicOrderDTO }) {
  const t = useTranslations("Order");
  const tCheckout = useTranslations("Checkout");
  const tm = useTranslations("Materials");
  const tc = useTranslations("Colors");
  const locale = useLocale();

  const dateFormatter = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const governorateName = order.governorateLabel
    ? localize(order.governorateLabel, locale)
    : order.governorate;

  const statusVariant =
    order.status === "cancelled"
      ? "danger"
      : order.status === "delivered"
        ? "success"
        : "gold";

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-small text-umber">{t("orderNumber")}</p>
            <CardTitle dir="ltr" className="text-start font-heading text-2xl">
              {order.orderNumber}
            </CardTitle>
          </div>
          <Badge variant={statusVariant}>{t(`statuses.${order.status}`)}</Badge>
        </CardHeader>
        <CardBody className="space-y-6 pb-6">
          <div className="grid gap-4 text-small sm:grid-cols-3">
            <div>
              <p className="text-small text-umber">{t("placedOn")}</p>
              <p className="mt-1 text-espresso">
                {dateFormatter.format(new Date(order.createdAt))}
              </p>
            </div>
            <div>
              <p className="text-small text-umber">{t("governorate")}</p>
              <p className="mt-1 text-espresso">{governorateName}</p>
            </div>
            <div>
              <p className="text-small text-umber">{t("paymentMethod")}</p>
              <p className="mt-1 text-espresso">
                {order.paymentMethod === "instapay"
                  ? tCheckout("instapay")
                  : tCheckout("vodafoneCash")}
              </p>
            </div>
          </div>

          {(order.tracking?.courier || order.tracking?.trackingNumber) && (
            <div className="grid gap-4 border border-espresso/12 bg-canvas/50 p-4 text-small sm:grid-cols-2">
              {order.tracking.courier && (
                <div>
                  <p className="text-small text-umber">{t("courier")}</p>
                  <p className="mt-1 text-gold-deep">{order.tracking.courier}</p>
                </div>
              )}
              {order.tracking.trackingNumber && (
                <div>
                  <p className="text-small text-umber">{t("trackingNumber")}</p>
                  <p dir="ltr" className="mt-1 text-start font-medium text-espresso">
                    {order.tracking.trackingNumber}
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="gold-line opacity-40" />

          <div>
            <h2 className="mb-4 type-eyebrow">{t("timelineTitle")}</h2>
            <OrderTimeline status={order.status} statusHistory={order.statusHistory} />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("itemsTitle")}</CardTitle>
        </CardHeader>
        <CardBody className="space-y-4 pb-6">
          <ul className="divide-y divide-espresso/10">
            {order.items.map((item, idx) => {
              const name = localize(item.name, locale);
              const details = [
                item.variant?.size,
                item.variant?.material && tm(item.variant.material as never),
                item.variant?.color && tc(item.variant.color as never),
              ]
                .filter(Boolean)
                .join(" · ");

              return (
                <li key={`${item.slug}-${idx}`} className="flex gap-4 py-4 first:pt-0">
                  <div className="relative size-16 shrink-0 overflow-hidden border border-espresso/12">
                    <Image
                      src={item.image}
                      alt={name}
                      fill
                      unoptimized={isApiMediaUrl(item.image)}
                      sizes="64px"
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-base text-espresso">{name}</p>
                      <span className="shrink-0 text-gold-deep">
                        {formatPrice(item.unitPrice * item.quantity, locale)}
                      </span>
                    </div>
                    <p className="text-small text-umber">
                      × {item.quantity}
                      {details ? ` · ${details}` : ""}
                    </p>
                    {item.customization && (
                      <p className="text-small text-gold-deep">
                        {item.customization.type === "text"
                          ? t("customText", { text: item.customization.text })
                          : t("customPhoto")}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="space-y-2 border-t border-espresso/12 pt-4 text-sm">
            <div className="flex justify-between text-espresso/80">
              <span>{tCheckout("subtotal")}</span>
              <span>{formatPrice(order.subtotal, locale)}</span>
            </div>
            <div className="flex justify-between text-espresso/80">
              <span>{tCheckout("shipping")}</span>
              <span>
                {order.shippingFee === 0
                  ? tCheckout("freeShipping")
                  : formatPrice(order.shippingFee, locale)}
              </span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-emerald-800">
                <span>
                  {tCheckout("discount")}
                  {order.couponCode ? ` (${order.couponCode})` : ""}
                </span>
                <span>−{formatPrice(order.discount, locale)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between border-t border-espresso/12 pt-3">
              <span className="text-base font-medium text-espresso">
                {tCheckout("total")}
              </span>
              <span className="font-heading text-2xl text-gold-deep">
                {formatPrice(order.total, locale)}
              </span>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
