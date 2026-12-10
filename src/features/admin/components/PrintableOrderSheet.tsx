import { useLocale, useTranslations } from "next-intl";
import { formatPrice, localize } from "@/shared/utils/format";
import type { AdminOrderDetailDTO } from "@/server/modules/orders/admin-service";

export function PrintableOrderSheet({ order }: { order: AdminOrderDetailDTO }) {
  const t = useTranslations("Admin.orderDetail.printSheet");
  const tCheckout = useTranslations("Checkout");
  const tOrder = useTranslations("Order");
  const tBrand = useTranslations("Brand");
  const tm = useTranslations("Materials");
  const tc = useTranslations("Colors");
  const locale = useLocale();

  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  const governorateName = order.customer.governorateLabel
    ? localize(order.customer.governorateLabel, locale)
    : order.customer.governorate;

  return (
    <section className="hidden bg-white text-black print:block">
      <div className="mb-6 flex items-start justify-between border-b-2 border-black pb-4">
        <div>
          <h1 className="text-2xl font-bold text-black">{tBrand("name")}</h1>
          <p className="text-sm text-neutral-700">{t("title")}</p>
        </div>
        <div className="text-end text-sm">
          <p dir="ltr" className="text-lg font-bold">
            {order.orderNumber}
          </p>
          <p className="text-neutral-700">
            {t("date")}: {dateFmt.format(new Date(order.createdAt))}
          </p>
          <p className="text-neutral-700">
            {tOrder("status")}: {tOrder(`statuses.${order.status}`)}
          </p>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-6 border border-neutral-400 p-4 text-sm">
        <div className="space-y-1">
          <p className="font-bold">
            {t("customer")}: {order.customer.name}
          </p>
          <p dir="ltr" className="text-start">
            {t("phone")}: {order.customer.phone}
          </p>
          {order.customer.email && <p dir="ltr">{order.customer.email}</p>}
        </div>
        <div className="space-y-1">
          <p className="font-bold">{t("address")}</p>
          <p>
            {governorateName} — {order.customer.address}
          </p>
          {order.notes && (
            <p className="pt-1 text-neutral-700">
              <span className="font-semibold">{t("notes")}:</span> {order.notes}
            </p>
          )}
        </div>
      </div>

      <table className="mb-6 w-full border-collapse text-start text-sm">
        <thead>
          <tr className="border-b-2 border-black">
            <th className="py-2 text-start">{t("item")}</th>
            <th className="py-2 text-start">{t("variant")}</th>
            <th className="py-2 text-center">{t("qty")}</th>
            <th className="py-2 text-end">{t("price")}</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item, idx) => {
            const variantText = [
              item.variant?.size,
              item.variant?.material && tm(item.variant.material as never),
              item.variant?.color && tc(item.variant.color as never),
            ]
              .filter(Boolean)
              .join(" · ");

            return (
              <tr key={`${item.slug}-${idx}`} className="border-b border-neutral-300">
                <td className="py-2 font-medium">{localize(item.name, locale)}</td>
                <td className="py-2 text-small text-neutral-800">
                  <div>{variantText || "—"}</div>
                  {item.customization?.type === "text" && (
                    <div className="mt-1 font-bold">
                      {tOrder("customText", { text: item.customization.text })}
                    </div>
                  )}
                  {item.customization?.type === "photo" && (
                    <div className="mt-1 font-semibold">{tOrder("customPhoto")}</div>
                  )}
                </td>
                <td className="py-2 text-center">{item.quantity}</td>
                <td className="py-2 text-end">
                  {formatPrice(item.unitPrice * item.quantity, locale)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="ms-auto max-w-xs space-y-1.5 border-t-2 border-black pt-3 text-sm">
        <div className="flex justify-between">
          <span>{tCheckout("subtotal")}</span>
          <span>{formatPrice(order.subtotal, locale)}</span>
        </div>
        <div className="flex justify-between">
          <span>{tCheckout("shipping")}</span>
          <span>
            {order.shippingFee === 0
              ? tCheckout("freeShipping")
              : formatPrice(order.shippingFee, locale)}
          </span>
        </div>
        {order.discount > 0 && (
          <div className="flex justify-between">
            <span>
              {tCheckout("discount")}
              {order.couponCode ? ` (${order.couponCode})` : ""}
            </span>
            <span>−{formatPrice(order.discount, locale)}</span>
          </div>
        )}
        <div className="flex justify-between border-t border-black pt-2 text-base font-bold">
          <span>{tCheckout("total")}</span>
          <span>{formatPrice(order.total, locale)}</span>
        </div>
      </div>
    </section>
  );
}
