import { getTranslations, setRequestLocale } from "next-intl/server";
import { OrderStatusBadge } from "@/features/admin/components/OrderStatusBadge";
import {
  Badge,
  buttonStyles,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { formatPrice, localize } from "@/shared/utils/format";
import { getAdminDashboardStats } from "@/server/modules/orders/admin-service";
import { maybeRunLazyOrderExpiry } from "@/server/modules/orders/expiry";
import { requireAdminPage } from "@/server/auth/admin/guard";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  await requireAdminPage(locale);

  await maybeRunLazyOrderExpiry();

  const [t, tCheckout, stats] = await Promise.all([
    getTranslations("Admin.dashboard"),
    getTranslations("Checkout"),
    getAdminDashboardStats(),
  ]);

  const numFmt = new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en");
  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", {
    dateStyle: "short",
    timeStyle: "short",
  });

  const kpis = [
    {
      label: t("awaitingReview"),
      value: numFmt.format(stats.awaitingReviewCount),
      highlight: stats.awaitingReviewCount > 0,
    },
    {
      label: t("todayOrders"),
      value: numFmt.format(stats.todayOrdersCount),
    },
    {
      label: t("confirmedRevenue"),
      value: formatPrice(stats.confirmedRevenueMonth, locale),
    },
    {
      label: t("toShip"),
      value: numFmt.format(stats.toShipCount),
    },
    {
      label: t("lowStock"),
      value: numFmt.format(stats.lowStockCount),
      highlight: stats.lowStockCount > 0,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 type-eyebrow">{t("eyebrow")}</p>
          <h1 className="text-section font-bold">{t("title")}</h1>
          <p className="mt-1 text-base text-espresso/80">{t("subtitle")}</p>
        </div>
        <Link href="/admin/orders" className={buttonStyles("outline", "md")}>
          {t("viewAllOrders")}
        </Link>
      </header>

      {/* KPI cards */}
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((kpi) => (
          <li key={kpi.label}>
            <Card className={kpi.highlight ? "border-gold" : undefined}>
              <CardBody className="space-y-2 py-5">
                <p className="text-small text-umber">{kpi.label}</p>
                <p className="font-heading text-2xl text-gold-deep">{kpi.value}</p>
              </CardBody>
            </Card>
          </li>
        ))}
      </ul>

      <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        {/* Needs attention */}
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>{t("needsAttentionTitle")}</CardTitle>
              <p className="mt-1 text-small text-umber">{t("needsAttentionSubtitle")}</p>
            </div>
            {stats.awaitingReviewCount > 0 && (
              <Badge variant="gold">{numFmt.format(stats.awaitingReviewCount)}</Badge>
            )}
          </CardHeader>
          <CardBody className="pb-6">
            {stats.needsAttention.length === 0 ? (
              <p className="py-8 text-center text-sm text-umber">
                {t("needsAttentionEmpty")}
              </p>
            ) : (
              <ul className="divide-y divide-espresso/10">
                {stats.needsAttention.map((order) => (
                  <li
                    key={order.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-2 last:pb-0"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span dir="ltr" className="text-sm font-medium text-espresso">
                          {order.orderNumber}
                        </span>
                        <OrderStatusBadge status={order.status} />
                      </div>
                      <p className="text-sm text-espresso">{order.customerName}</p>
                      <p className="text-small text-umber">
                        {dateFmt.format(new Date(order.createdAt))} ·{" "}
                        {order.paymentMethod === "instapay"
                          ? tCheckout("instapay")
                          : tCheckout("vodafoneCash")}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-sm font-medium text-espresso">
                        {formatPrice(order.total, locale)}
                      </span>
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className={buttonStyles("outline", "sm")}
                      >
                        {t("reviewOrder")}
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>

        {/* Low stock products */}
        <Card>
          <CardHeader>
            <CardTitle>{t("lowStock")}</CardTitle>
          </CardHeader>
          <CardBody className="pb-6">
            {stats.lowStockProducts.length === 0 ? (
              <p className="py-8 text-center text-sm text-umber">{t("lowStockEmpty")}</p>
            ) : (
              <ul className="divide-y divide-espresso/10">
                {stats.lowStockProducts.map((product) => (
                  <li
                    key={product.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-2 last:pb-0"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm text-espresso">
                        {localize(product.name, locale)}
                      </p>
                      <p dir="ltr" className="text-start text-small text-umber">
                        {product.slug}
                      </p>
                    </div>
                    <Badge variant={product.stock === 0 ? "danger" : "outline"}>
                      {t("stockLeft", { count: product.stock })}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
