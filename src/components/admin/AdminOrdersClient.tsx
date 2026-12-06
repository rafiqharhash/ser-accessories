"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { OrderStatusBadge } from "@/components/admin/OrderStatusBadge";
import {
  Button,
  buttonStyles,
  Card,
  CardBody,
  Input,
  Select,
  useToast,
} from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import type { ShippingZoneDTO } from "@/lib/data/shipping-zones";
import { formatPrice, localize } from "@/lib/format";
import type { AdminOrderListItemDTO } from "@/lib/orders/admin-service";
import { ORDER_STATUSES, type AdminOrdersQuery } from "@/lib/schemas/admin-orders";
import type { OrderStatus } from "@/models/Order";

export interface AdminOrdersClientProps {
  initialItems: AdminOrderListItemDTO[];
  initialPagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  initialQuery: AdminOrdersQuery;
  zones: ShippingZoneDTO[];
}

function buildSearchParams(q: AdminOrdersQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (q.status.length > 0) params.set("status", q.status.join(","));
  if (q.paymentMethod) params.set("paymentMethod", q.paymentMethod);
  if (q.governorate) params.set("governorate", q.governorate);
  if (q.dateFrom) params.set("dateFrom", q.dateFrom);
  if (q.dateTo) params.set("dateTo", q.dateTo);
  if (q.search) params.set("search", q.search);
  if (q.sort !== "newest") params.set("sort", q.sort);
  if (q.page > 1) params.set("page", String(q.page));
  if (q.limit !== 20) params.set("limit", String(q.limit));
  return params;
}

export function AdminOrdersClient({
  initialItems,
  initialPagination,
  initialQuery,
  zones,
}: AdminOrdersClientProps) {
  const t = useTranslations("Admin.orders");
  const tStatuses = useTranslations("Order.statuses");
  const tCheckout = useTranslations("Checkout");
  const locale = useLocale();
  const { toast } = useToast();

  const [query, setQuery] = useState<AdminOrdersQuery>(initialQuery);
  const [searchDraft, setSearchDraft] = useState(initialQuery.search ?? "");
  const [items, setItems] = useState(initialItems);
  const [pagination, setPagination] = useState(initialPagination);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  const isFirstRender = useRef(true);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const controller = new AbortController();
    const params = buildSearchParams(query);
    const qs = params.toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);

    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/orders?${qs}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("LOAD_FAILED");
        const json = (await res.json()) as {
          data?: {
            items: AdminOrderListItemDTO[];
            pagination: typeof initialPagination;
          };
        };
        if (json.data) {
          setItems(json.data.items);
          setPagination(json.data.pagination);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        toast(t("loadError"), "error");
      } finally {
        setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [query, t, toast]);

  // Debounce text search updates.
  useEffect(() => {
    const trimmed = searchDraft.trim() || undefined;
    if (trimmed === query.search) return;
    const handle = window.setTimeout(() => {
      setQuery((prev) => ({ ...prev, search: trimmed, page: 1 }));
    }, 300);
    return () => window.clearTimeout(handle);
  }, [searchDraft, query.search]);

  function toggleStatus(status: OrderStatus) {
    setQuery((prev) => {
      const exists = prev.status.includes(status);
      const next = exists
        ? prev.status.filter((s) => s !== status)
        : [...prev.status, status];
      return { ...prev, status: next, page: 1 };
    });
  }

  function resetAll() {
    setSearchDraft("");
    setQuery({
      status: [],
      governorate: undefined,
      search: undefined,
      sort: "newest",
      page: 1,
      limit: 20,
    });
  }

  async function handleExportCsv() {
    setExporting(true);
    try {
      const qs = buildSearchParams(query).toString();
      const res = await fetch(`/api/admin/orders/export?${qs}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("EXPORT_FAILED");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `ser-orders-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast(t("loadError"), "error");
    } finally {
      setExporting(false);
    }
  }

  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", {
    dateStyle: "short",
    timeStyle: "short",
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs tracking-[0.3em] text-gold">{t("eyebrow")}</p>
          <h1 className="text-3xl sm:text-4xl">{t("title")}</h1>
          <p className="mt-1 text-base text-cream/70">{t("subtitle")}</p>
        </div>
        <Button
          variant="outline"
          onClick={() => void handleExportCsv()}
          disabled={exporting}
        >
          {exporting ? t("exporting") : t("exportCsv")}
        </Button>
      </header>

      {/* Filters */}
      <Card>
        <CardBody className="space-y-5 py-5">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Input
              type="search"
              label={t("searchLabel")}
              placeholder={t("searchPlaceholder")}
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
            />

            <Select
              label={t("paymentFilter")}
              value={query.paymentMethod ?? ""}
              onChange={(event) =>
                setQuery((prev) => ({
                  ...prev,
                  paymentMethod:
                    (event.target.value as "instapay" | "vodafone_cash") || undefined,
                  page: 1,
                }))
              }
              options={[
                { value: "", label: t("allPayments") },
                { value: "instapay", label: tCheckout("instapay") },
                { value: "vodafone_cash", label: tCheckout("vodafoneCash") },
              ]}
            />

            <Select
              label={t("governorateFilter")}
              value={query.governorate ?? ""}
              onChange={(event) =>
                setQuery((prev) => ({
                  ...prev,
                  governorate: event.target.value || undefined,
                  page: 1,
                }))
              }
              options={[
                { value: "", label: t("allGovernorates") },
                ...zones.map((zone) => ({
                  value: zone.governorate.en,
                  label: localize(zone.governorate, locale),
                })),
              ]}
            />

            <Select
              label={t("sortLabel")}
              value={query.sort}
              onChange={(event) =>
                setQuery((prev) => ({
                  ...prev,
                  sort: event.target.value as AdminOrdersQuery["sort"],
                  page: 1,
                }))
              }
              options={[
                { value: "newest", label: t("sortNewest") },
                { value: "oldest", label: t("sortOldest") },
                { value: "totalDesc", label: t("sortTotalDesc") },
                { value: "totalAsc", label: t("sortTotalAsc") },
              ]}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-[12rem_12rem_1fr] lg:items-end">
            <Input
              type="date"
              dir="ltr"
              label={t("dateFrom")}
              value={query.dateFrom ?? ""}
              onChange={(event) =>
                setQuery((prev) => ({
                  ...prev,
                  dateFrom: event.target.value || undefined,
                  page: 1,
                }))
              }
            />
            <Input
              type="date"
              dir="ltr"
              label={t("dateTo")}
              value={query.dateTo ?? ""}
              onChange={(event) =>
                setQuery((prev) => ({
                  ...prev,
                  dateTo: event.target.value || undefined,
                  page: 1,
                }))
              }
            />
            <div className="flex justify-end">
              <Button variant="ghost" size="sm" onClick={resetAll}>
                {t("reset")}
              </Button>
            </div>
          </div>

          {/* Status multi-select chips */}
          <fieldset className="space-y-2">
            <legend className="text-xs tracking-wide text-gold-light">
              {t("statusFilter")}
            </legend>
            <div className="flex flex-wrap gap-2">
              {ORDER_STATUSES.map((status) => {
                const active = query.status.includes(status);
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleStatus(status)}
                    className={cn(
                      "border px-3 py-1.5 text-xs transition-colors duration-200",
                      active
                        ? "border-gold bg-gold/15 text-gold-light"
                        : "border-gold/25 text-cream/75 hover:border-gold/60",
                    )}
                  >
                    {tStatuses(status)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </CardBody>
      </Card>

      <div className="flex items-center justify-between text-sm text-muted">
        <p role="status" aria-live="polite">
          {t("resultsCount", { count: pagination.total })}
        </p>
        <p>{t("pageOf", { page: pagination.page, totalPages: pagination.totalPages })}</p>
      </div>

      {loading ? (
        <div className="space-y-3" aria-busy="true">
          {Array.from({ length: 5 }, (_, i) => (
            <div
              key={i}
              className="h-16 animate-pulse border border-gold/15 bg-charcoal"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardBody className="space-y-3 py-14 text-center">
            <h2 className="text-lg text-gold-light">{t("emptyTitle")}</h2>
            <p className="text-sm text-cream/70">{t("emptyText")}</p>
            <Button variant="outline" size="sm" onClick={resetAll}>
              {t("reset")}
            </Button>
          </CardBody>
        </Card>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto border border-gold/25 bg-charcoal md:block">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-gold/25 bg-ink/60 text-xs text-gold-light">
                <tr>
                  <th className="px-4 py-3 text-start font-heading">{t("colOrder")}</th>
                  <th className="px-4 py-3 text-start font-heading">{t("colDate")}</th>
                  <th className="px-4 py-3 text-start font-heading">
                    {t("colCustomer")}
                  </th>
                  <th className="px-4 py-3 text-start font-heading">{t("colPhone")}</th>
                  <th className="px-4 py-3 text-start font-heading">
                    {t("colGovernorate")}
                  </th>
                  <th className="px-4 py-3 text-start font-heading">{t("colPayment")}</th>
                  <th className="px-4 py-3 text-start font-heading">{t("colTotal")}</th>
                  <th className="px-4 py-3 text-start font-heading">{t("colStatus")}</th>
                  <th className="px-4 py-3 text-end font-heading">{t("colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gold/15">
                {items.map((order) => (
                  <tr key={order.id} className="transition-colors hover:bg-gold/5">
                    <td
                      dir="ltr"
                      className="px-4 py-3 text-start font-heading text-gold-light"
                    >
                      {order.orderNumber}
                    </td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap text-muted">
                      {dateFmt.format(new Date(order.createdAt))}
                    </td>
                    <td className="px-4 py-3 text-cream">{order.customerName}</td>
                    <td dir="ltr" className="px-4 py-3 text-start text-cream/85">
                      {order.customerPhone}
                    </td>
                    <td className="px-4 py-3 text-cream/85">
                      {order.governorateLabel
                        ? localize(order.governorateLabel, locale)
                        : order.governorate}
                    </td>
                    <td className="px-4 py-3 text-xs text-cream/80">
                      {order.paymentMethod === "instapay"
                        ? tCheckout("instapay")
                        : tCheckout("vodafoneCash")}
                    </td>
                    <td className="px-4 py-3 font-heading text-gold">
                      {formatPrice(order.total, locale)}
                    </td>
                    <td className="px-4 py-3">
                      <OrderStatusBadge status={order.status} />
                    </td>
                    <td className="px-4 py-3 text-end">
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className={buttonStyles("outline", "sm")}
                      >
                        {t("viewDetails")}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="space-y-3 md:hidden">
            {items.map((order) => (
              <li key={order.id}>
                <Card>
                  <CardBody className="space-y-3 py-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p
                          dir="ltr"
                          className="text-start font-heading text-base text-gold-light"
                        >
                          {order.orderNumber}
                        </p>
                        <p className="text-xs text-muted">
                          {dateFmt.format(new Date(order.createdAt))}
                        </p>
                      </div>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <p className="text-muted">{t("colCustomer")}</p>
                        <p className="text-cream">{order.customerName}</p>
                      </div>
                      <div>
                        <p className="text-muted">{t("colPhone")}</p>
                        <p dir="ltr" className="text-start text-cream">
                          {order.customerPhone}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted">{t("colGovernorate")}</p>
                        <p className="text-cream">
                          {order.governorateLabel
                            ? localize(order.governorateLabel, locale)
                            : order.governorate}
                        </p>
                      </div>
                      <div>
                        <p className="text-muted">{t("colPayment")}</p>
                        <p className="text-cream">
                          {order.paymentMethod === "instapay"
                            ? tCheckout("instapay")
                            : tCheckout("vodafoneCash")}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t border-gold/15 pt-3">
                      <span className="font-heading text-base text-gold">
                        {formatPrice(order.total, locale)}
                      </span>
                      <Link
                        href={`/admin/orders/${order.id}`}
                        className={buttonStyles("outline", "sm")}
                      >
                        {t("viewDetails")}
                      </Link>
                    </div>
                  </CardBody>
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 pt-2">
          <Button
            variant="outline"
            size="sm"
            disabled={pagination.page <= 1 || loading}
            onClick={() =>
              setQuery((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))
            }
          >
            {t("prevPage")}
          </Button>
          <span className="text-sm text-muted">
            {t("pageOf", {
              page: pagination.page,
              totalPages: pagination.totalPages,
            })}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={pagination.page >= pagination.totalPages || loading}
            onClick={() =>
              setQuery((prev) => ({
                ...prev,
                page: Math.min(pagination.totalPages, prev.page + 1),
              }))
            }
          >
            {t("nextPage")}
          </Button>
        </div>
      )}
    </div>
  );
}
