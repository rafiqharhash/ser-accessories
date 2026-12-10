import { useLocale, useTranslations } from "next-intl";
import { buttonStyles } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { CustomerOrderSummaryDTO } from "@/server/modules/customers/service";
import { formatPrice } from "@/shared/utils/format";

export function OrderHistory({ orders }: { orders: CustomerOrderSummaryDTO[] }) {
  const t = useTranslations("Account");
  const tStatus = useTranslations("Order.statuses");
  const locale = useLocale();
  const dateFormat = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", {
    dateStyle: "medium",
  });

  if (orders.length === 0) {
    return (
      <div className="flex flex-col items-start gap-4 rounded-xl bg-sunken p-6">
        <p className="font-medium">{t("noOrdersTitle")}</p>
        <p className="text-small text-umber">{t("noOrdersText")}</p>
        <Link href="/shop" className={buttonStyles("primary", "sm")}>
          {t("startShopping")}
        </Link>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-espresso/10">
      {orders.map((order) => (
        <li key={order.orderNumber}>
          <Link
            href={{
              pathname: `/order/${order.orderNumber}`,
              query: { token: order.token },
            }}
            className="group flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-lg py-4"
          >
            <span className="flex flex-col">
              <span
                dir="ltr"
                className="self-start font-medium group-hover:text-gold-deep"
              >
                #{order.orderNumber}
              </span>
              <span className="text-small text-umber">
                {dateFormat.format(new Date(order.createdAt))} ·{" "}
                {t("itemCount", { count: order.itemCount })}
              </span>
            </span>
            <span className="flex items-center gap-4">
              <span className="rounded-full border border-espresso/15 px-3 py-0.5 text-xs font-semibold">
                {tStatus(order.status)}
              </span>
              <span className="font-medium">{formatPrice(order.total, locale)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
