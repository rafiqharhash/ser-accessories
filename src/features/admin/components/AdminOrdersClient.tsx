"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { OrderStatusBadge } from "./OrderStatusBadge";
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
import { cn } from "@/shared/utils/cn";
import type { ShippingZoneDTO } from "@/server/modules/shipping/queries";
import { formatPrice, localize } from "@/shared/utils/format";
import type { AdminOrderListItemDTO } from "@/server/modules/orders/admin-service";
import { ORDER_STATUSES, type AdminOrdersQuery } from "@/shared/schemas/admin-orders";
import type { OrderStatus } from "@/server/db/models/Order";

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
          <p className="mb-2 type-eyebrow">{t("eyebrow")}</p>
          <h1 className="text-section font-bold">{t("title")}</h1>
          <p className="mt-1 text-base text-espresso/70">{t("subtitle")}</p>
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
            <legend className="type-label">{t("statusFilter")}</legend>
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
                      "border px-3 py-1.5 text-small transition-colors duration-200",
                      active
                        ? "border-gold bg-gold/15 text-gold-deep"
                        : "border-espresso/12 text-espresso/75 hover:border-gold",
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

      <div className="flex items-center justify-between text-sm text-umber">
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
              className="h-16 animate-pulse rounded-xl border border-espresso/12 bg-surface"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardBody className="space-y-3 py-14 text-center">
            <h2 className="text-lg text-gold-deep">{t("emptyTitle")}</h2>
            <p className="text-sm text-espresso/70">{t("emptyText")}</p>
            <Button variant="outline" size="sm" onClick={resetAll}>
              {t("reset")}
            </Button>
          </CardBody>
        </Card>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-xl border border-espresso/12 bg-surface md:block">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-espresso/12 bg-canvas/60 text-small text-gold-deep">
                <tr>
                  <th className="px-4 py-3 text-start font-medium">{t("colOrder")}</th>
                  <th className="px-4 py-3 text-start font-medium">{t("colDate")}</th>
                  <th className="px-4 py-3 text-start font-medium">{t("colCustomer")}</th>
                  <th className="px-4 py-3 text-start font-medium">{t("colPhone")}</th>
                  <th className="px-4 py-3 text-start font-medium">
                    {t("colGovernorate")}
                  </th>
                  <th className="px-4 py-3 text-start font-medium">{t("colPayment")}</th>
                  <th className="px-4 py-3 text-start font-medium">{t("colTotal")}</th>
                  <th className="px-4 py-3 text-start font-medium">{t("colStatus")}</th>
                  <th className="px-4 py-3 text-end font-medium">{t("colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-espresso/10">
                {items.map((order) => (
                  <tr key={order.id} className="transition-colors hover:bg-gold/5">
                    <td
                      dir="ltr"
                      className="px-4 py-3 text-start font-medium text-espresso"
                    >
                      {order.orderNumber}
                    </td>
                    <td className="px-4 py-3 text-small whitespace-nowrap text-umber">
                      {dateFmt.format(new Date(order.createdAt))}
                    </td>
                    <td className="px-4 py-3 text-espresso">{order.customerName}</td>
                    <td dir="ltr" className="px-4 py-3 text-start text-espresso/85">
                      {order.customerPhone}
                    </td>
                    <td className="px-4 py-3 text-espresso/85">
                      {order.governorateLabel
                        ? localize(order.governorateLabel, locale)
                        : order.governorate}
                    </td>
                    <td className="px-4 py-3 text-small text-espresso/80">
                      {order.paymentMethod === "instapay"
                        ? tCheckout("instapay")
                        : tCheckout("vodafoneCash")}
                    </td>
                    <td className="px-4 py-3 font-medium text-espresso">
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
                          className="text-start text-base font-medium text-espresso"
                        >
                          {order.orderNumber}
                        </p>
                        <p className="text-small text-umber">
                          {dateFmt.format(new Date(order.createdAt))}
                        </p>
                      </div>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-small">
                      <div>
                        <p className="text-umber">{t("colCustomer")}</p>
                        <p className="text-espresso">{order.customerName}</p>
                      </div>
                      <div>
                        <p className="text-umber">{t("colPhone")}</p>
                        <p dir="ltr" className="text-start text-espresso">
                          {order.customerPhone}
                        </p>
                      </div>
                      <div>
                        <p className="text-umber">{t("colGovernorate")}</p>
                        <p className="text-espresso">
                          {order.governorateLabel
                            ? localize(order.governorateLabel, locale)
                            : order.governorate}
                        </p>
                      </div>
                      <div>
                        <p className="text-umber">{t("colPayment")}</p>
                        <p className="text-espresso">
                          {order.paymentMethod === "instapay"
                            ? tCheckout("instapay")
                            : tCheckout("vodafoneCash")}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t border-espresso/12 pt-3">
                      <span className="text-base font-medium text-espresso">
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
          <span className="text-sm text-umber">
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
