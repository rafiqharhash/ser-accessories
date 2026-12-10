"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Badge,
  Button,
  buttonStyles,
  Card,
  CardBody,
  Input,
  Modal,
  Select,
  useToast,
} from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { AdminProductDTO } from "@/lib/admin/products-service";
import { formatPrice, localize } from "@/lib/format";
import type { AdminProductsQuery } from "@/lib/schemas/admin-5b";
import type { AdminRole } from "@/models/AdminUser";

export interface AdminProductsClientProps {
  initialItems: AdminProductDTO[];
  initialPagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  initialQuery: AdminProductsQuery;
  adminRole: AdminRole;
}

function buildParams(q: AdminProductsQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (q.search) params.set("search", q.search);
  if (q.category) params.set("category", q.category);
  if (q.active !== "all") params.set("active", q.active);
  if (q.lowStock) params.set("lowStock", "true");
  if (q.page > 1) params.set("page", String(q.page));
  if (q.limit !== 20) params.set("limit", String(q.limit));
  return params;
}

export function AdminProductsClient({
  initialItems,
  initialPagination,
  initialQuery,
  adminRole,
}: AdminProductsClientProps) {
  const t = useTranslations("Admin.products");
  const tCat = useTranslations("Categories");
  const tCommon = useTranslations("Common");
  const locale = useLocale();
  const { toast } = useToast();

  const [query, setQuery] = useState<AdminProductsQuery>(initialQuery);
  const [searchDraft, setSearchDraft] = useState(initialQuery.search ?? "");
  const [items, setItems] = useState(initialItems);
  const [pagination, setPagination] = useState(initialPagination);
  const [loading, setLoading] = useState(false);

  const [stockDrafts, setStockDrafts] = useState<Record<string, string>>({});
  const [savingStockId, setSavingStockId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminProductDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isFirst = useRef(true);

  useEffect(() => {
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }

    const controller = new AbortController();
    const qs = buildParams(query).toString();
    const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, "", nextUrl);

    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/admin/products?${qs}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("LOAD_FAILED");
        const json = (await res.json()) as {
          data?: {
            items: AdminProductDTO[];
            pagination: typeof initialPagination;
          };
        };
        if (json.data) {
          setItems(json.data.items);
          setPagination(json.data.pagination);
        }
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") return;
        toast(t("form.errors.GENERIC"), "error");
      } finally {
        setLoading(false);
      }
    }

    void load();
    return () => controller.abort();
  }, [query, t, toast]);

  useEffect(() => {
    const trimmed = searchDraft.trim() || undefined;
    if (trimmed === query.search) return;
    const handle = window.setTimeout(() => {
      setQuery((prev) => ({ ...prev, search: trimmed, page: 1 }));
    }, 300);
    return () => window.clearTimeout(handle);
  }, [searchDraft, query.search]);

  async function saveQuickStock(product: AdminProductDTO) {
    const raw = stockDrafts[product.id] ?? String(product.stock);
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < 0) {
      toast(t("form.errors.GENERIC"), "error");
      return;
    }

    setSavingStockId(product.id);
    try {
      const res = await fetch(`/api/admin/products/${product.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stock: parsed, version: product.version }),
      });
      const json = (await res.json()) as {
        data?: { product: AdminProductDTO };
        error?: { code?: string };
      };
      if (!res.ok || !json.data?.product) {
        const code = json.error?.code;
        toast(
          code === "VERSION_CONFLICT"
            ? t("form.errors.VERSION_CONFLICT")
            : t("form.errors.GENERIC"),
          "error",
        );
        return;
      }

      setItems((prev) => prev.map((p) => (p.id === product.id ? json.data!.product : p)));
      setStockDrafts((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
      toast(t("stockSaved"), "success");
    } catch {
      toast(t("form.errors.GENERIC"), "error");
    } finally {
      setSavingStockId(null);
    }
  }

  async function confirmArchiveOrDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/admin/products/${pendingDelete.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as {
        data?: { action: "archived" | "deleted" };
        error?: { code?: string };
      };
      if (!res.ok || !json.data) {
        const code = json.error?.code;
        toast(
          code === "OWNER_REQUIRED_TO_DELETE"
            ? t("form.errors.OWNER_REQUIRED_TO_DELETE")
            : t("form.errors.GENERIC"),
          "error",
        );
        return;
      }

      if (json.data.action === "archived") {
        setItems((prev) =>
          prev.map((p) => (p.id === pendingDelete.id ? { ...p, active: false } : p)),
        );
        toast(t("archivedSuccess"), "success");
      } else {
        setItems((prev) => prev.filter((p) => p.id !== pendingDelete.id));
        toast(t("deletedSuccess"), "success");
      }
      setPendingDelete(null);
    } catch {
      toast(t("form.errors.GENERIC"), "error");
    } finally {
      setDeleting(false);
    }
  }

  function resetFilters() {
    setSearchDraft("");
    setQuery({
      search: undefined,
      category: undefined,
      active: "all",
      lowStock: false,
      page: 1,
      limit: 20,
    });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 type-eyebrow text-gold">{t("eyebrow")}</p>
          <h1 className="text-section font-bold">{t("title")}</h1>
          <p className="mt-1 text-base text-cream/70">{t("subtitle")}</p>
        </div>
        <Link href="/admin/products/new" className={buttonStyles("primary", "md")}>
          {t("newProduct")}
        </Link>
      </header>

      <Card>
        <CardBody className="space-y-4 py-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Input
              type="search"
              label={t("searchLabel")}
              placeholder={t("searchPlaceholder")}
              value={searchDraft}
              onChange={(event) => setSearchDraft(event.target.value)}
            />

            <Select
              label={t("categoryLabel")}
              value={query.category ?? ""}
              onChange={(event) =>
                setQuery((prev) => ({
                  ...prev,
                  category: (event.target.value as "ring" | "bracelet") || undefined,
                  page: 1,
                }))
              }
              options={[
                { value: "", label: t("allCategories") },
                { value: "ring", label: tCat("ring") },
                { value: "bracelet", label: tCat("bracelet") },
              ]}
            />

            <Select
              label={t("statusLabel")}
              value={query.active}
              onChange={(event) =>
                setQuery((prev) => ({
                  ...prev,
                  active: event.target.value as "all" | "active" | "inactive",
                  page: 1,
                }))
              }
              options={[
                { value: "all", label: t("allStatuses") },
                { value: "active", label: t("activeOnly") },
                { value: "inactive", label: t("inactiveOnly") },
              ]}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-6">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-cream/90">
                <input
                  type="checkbox"
                  checked={Boolean(query.lowStock)}
                  onChange={(event) =>
                    setQuery((prev) => ({
                      ...prev,
                      lowStock: event.target.checked,
                      page: 1,
                    }))
                  }
                  className="size-4 accent-gold"
                />
                {t("lowStockOnly")}
              </label>
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                {t("reset")}
              </Button>
            </div>
          </div>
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
              className="h-20 animate-pulse border border-gold/15 bg-charcoal"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardBody className="space-y-3 py-14 text-center">
            <h2 className="text-lg text-gold-light">{t("emptyTitle")}</h2>
            <p className="text-sm text-cream/70">{t("emptyText")}</p>
            <Link href="/admin/products/new" className={buttonStyles("outline", "sm")}>
              {t("newProduct")}
            </Link>
          </CardBody>
        </Card>
      ) : (
        <>
          {/* Mobile stacked cards */}
          <ul className="space-y-3 md:hidden">
            {items.map((product) => {
              const name = localize(product.name, locale);
              const draftStock = stockDrafts[product.id];
              const showSave =
                draftStock !== undefined && draftStock !== String(product.stock);
              const canShowDelete = product.hasOrders || adminRole === "owner";

              return (
                <li key={product.id}>
                  <Card>
                    <CardBody className="space-y-4 py-4">
                      <div className="flex items-start gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={product.images[0] || "/logo.png"}
                          alt={name}
                          width={56}
                          height={56}
                          loading="lazy"
                          decoding="async"
                          className="size-14 shrink-0 border border-gold/25 object-cover"
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="truncate font-heading text-product text-cream">
                            {name}
                          </p>
                          <p
                            dir="ltr"
                            className="truncate text-start text-small text-muted"
                          >
                            {product.slug}
                          </p>
                          <p className="text-small text-cream/80">
                            {tCat(product.category)} ·{" "}
                            <span className="font-heading text-gold-light">
                              {formatPrice(product.price, locale)}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant={product.active ? "success" : "muted"}>
                          {product.active ? t("activeBadge") : t("archivedBadge")}
                        </Badge>
                        {product.featured && (
                          <Badge variant="gold">{t("featuredBadge")}</Badge>
                        )}
                        {product.stock === 0 ? (
                          <Badge variant="danger">{t("outOfStockBadge")}</Badge>
                        ) : product.stock <= 3 ? (
                          <Badge variant="gold">{t("lowStockBadge")}</Badge>
                        ) : null}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gold/15 pt-3">
                        {product.hasVariantStock ? (
                          <span className="text-small text-cream">
                            {t("colStock")}: {product.stock} ({t("variantStockManaged")})
                          </span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              inputMode="numeric"
                              min={0}
                              dir="ltr"
                              aria-label={`${t("colStock")} ${name}`}
                              value={draftStock ?? String(product.stock)}
                              onChange={(event) =>
                                setStockDrafts((prev) => ({
                                  ...prev,
                                  [product.id]: event.target.value,
                                }))
                              }
                              className="min-h-11 w-24 border border-gold/30 bg-ink px-3 py-1.5 text-base text-cream focus:border-gold focus:outline-none"
                            />
                            {showSave && (
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={savingStockId === product.id}
                                onClick={() => void saveQuickStock(product)}
                              >
                                {t("saveStock")}
                              </Button>
                            )}
                          </div>
                        )}

                        <div className="flex flex-wrap gap-2">
                          <Link
                            href={`/admin/products/${product.id}`}
                            className={buttonStyles("outline", "sm")}
                          >
                            {t("editAction")}
                          </Link>
                          {canShowDelete &&
                            (product.hasOrders ||
                              product.active ||
                              adminRole === "owner") && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setPendingDelete(product)}
                                className="text-red-300 hover:text-red-200"
                              >
                                {product.hasOrders
                                  ? t("archiveAction")
                                  : t("deleteAction")}
                              </Button>
                            )}
                        </div>
                      </div>
                    </CardBody>
                  </Card>
                </li>
              );
            })}
          </ul>

          {/* Desktop table */}
          <div className="hidden overflow-x-auto border border-gold/25 bg-charcoal md:block">
            <table className="w-full text-start text-sm">
              <thead className="border-b border-gold/25 bg-ink/60 text-small text-gold-light">
                <tr>
                  <th className="px-4 py-3 text-start font-heading">{t("colProduct")}</th>
                  <th className="px-4 py-3 text-start font-heading">
                    {t("colCategory")}
                  </th>
                  <th className="px-4 py-3 text-start font-heading">{t("colPrice")}</th>
                  <th className="px-4 py-3 text-start font-heading">{t("colStock")}</th>
                  <th className="px-4 py-3 text-start font-heading">{t("colStatus")}</th>
                  <th className="px-4 py-3 text-end font-heading">{t("colActions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gold/15">
                {items.map((product) => {
                  const name = localize(product.name, locale);
                  const draftStock = stockDrafts[product.id];
                  const showSave =
                    draftStock !== undefined && draftStock !== String(product.stock);
                  const canShowDelete = product.hasOrders || adminRole === "owner";

                  return (
                    <tr key={product.id} className="hover:bg-gold/5">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={product.images[0] || "/logo.png"}
                            alt={name}
                            width={48}
                            height={48}
                            loading="lazy"
                            decoding="async"
                            className="size-12 shrink-0 border border-gold/25 object-cover"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-heading text-cream">{name}</p>
                            <p dir="ltr" className="text-start text-small text-muted">
                              {product.slug}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-cream/85">
                        {tCat(product.category)}
                      </td>
                      <td className="px-4 py-3 font-heading whitespace-nowrap text-gold-light">
                        {formatPrice(product.price, locale)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          {product.hasVariantStock ? (
                            <span className="text-small text-cream">
                              {product.stock} ({t("variantStockManaged")})
                            </span>
                          ) : (
                            <>
                              <input
                                type="number"
                                inputMode="numeric"
                                min={0}
                                dir="ltr"
                                aria-label={`${t("colStock")} ${name}`}
                                value={draftStock ?? String(product.stock)}
                                onChange={(event) =>
                                  setStockDrafts((prev) => ({
                                    ...prev,
                                    [product.id]: event.target.value,
                                  }))
                                }
                                className="min-h-11 w-20 border border-gold/30 bg-ink px-2 py-1 text-base text-cream focus:border-gold focus:outline-none"
                              />
                              {showSave && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={savingStockId === product.id}
                                  onClick={() => void saveQuickStock(product)}
                                >
                                  {t("saveStock")}
                                </Button>
                              )}
                            </>
                          )}
                          {product.stock === 0 ? (
                            <Badge variant="danger">{t("outOfStockBadge")}</Badge>
                          ) : product.stock <= 3 ? (
                            <Badge variant="gold">{t("lowStockBadge")}</Badge>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant={product.active ? "success" : "muted"}>
                            {product.active ? t("activeBadge") : t("archivedBadge")}
                          </Badge>
                          {product.featured && (
                            <Badge variant="gold">{t("featuredBadge")}</Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-end">
                        <div className="inline-flex flex-wrap justify-end gap-2">
                          <Link
                            href={`/admin/products/${product.id}`}
                            className={buttonStyles("outline", "sm")}
                          >
                            {t("editAction")}
                          </Link>
                          {canShowDelete &&
                            (product.hasOrders ||
                              product.active ||
                              adminRole === "owner") && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setPendingDelete(product)}
                                className="text-red-300 hover:text-red-200"
                              >
                                {product.hasOrders
                                  ? t("archiveAction")
                                  : t("deleteAction")}
                              </Button>
                            )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3">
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

      <Modal
        open={pendingDelete !== null}
        onClose={() => !deleting && setPendingDelete(null)}
        closeLabel={tCommon("close")}
        title={
          pendingDelete?.hasOrders ? t("confirmArchiveTitle") : t("confirmDeleteTitle")
        }
        footer={
          <>
            <Button
              variant="ghost"
              disabled={deleting}
              onClick={() => setPendingDelete(null)}
            >
              {t("cancelButton")}
            </Button>
            <Button disabled={deleting} onClick={() => void confirmArchiveOrDelete()}>
              {pendingDelete?.hasOrders
                ? t("confirmArchiveButton")
                : t("confirmDeleteButton")}
            </Button>
          </>
        }
      >
        {pendingDelete && (
          <p className="text-sm">
            {pendingDelete.hasOrders
              ? t("confirmArchiveText", {
                  name: localize(pendingDelete.name, locale),
                })
              : t("confirmDeleteText", {
                  name: localize(pendingDelete.name, locale),
                })}
          </p>
        )}
      </Modal>
    </div>
  );
}
