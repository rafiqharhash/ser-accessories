"use client";

import Image from "next/image";
import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { OrderStatusBadge } from "./OrderStatusBadge";
import { PrintableOrderSheet } from "./PrintableOrderSheet";
import { ReceiptViewer } from "./ReceiptViewer";
import {
  Badge,
  Button,
  buttonStyles,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Input,
  MonogramPreview,
  Modal,
  Textarea,
  useToast,
} from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatPrice, localize } from "@/shared/utils/format";
import { isApiMediaUrl } from "@/shared/utils/image";
import type { AdminOrderDetailDTO } from "@/server/modules/orders/admin-service";
import {
  requiresOwnerToCancel,
  requiresTransitionReason,
} from "@/shared/orders/workflow";
import type { AdminRole } from "@/server/db/models/AdminUser";
import type { OrderStatus } from "@/server/db/models/Order";

export interface AdminOrderDetailClientProps {
  initialOrder: AdminOrderDetailDTO;
  adminRole: AdminRole;
}

function toWhatsappDigits(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0")) return `20${digits.slice(1)}`;
  return digits;
}

export function AdminOrderDetailClient({
  initialOrder,
  adminRole,
}: AdminOrderDetailClientProps) {
  const t = useTranslations("Admin.orderDetail");
  const tOrder = useTranslations("Order");
  const tCheckout = useTranslations("Checkout");
  const tCommon = useTranslations("Common");
  const tm = useTranslations("Materials");
  const tc = useTranslations("Colors");
  const locale = useLocale();
  const { toast } = useToast();

  const [order, setOrder] = useState<AdminOrderDetailDTO>(initialOrder);
  const [refreshing, setRefreshing] = useState(false);
  const [conflictBanner, setConflictBanner] = useState(false);

  // Status transition modal state
  const [pendingStatus, setPendingStatus] = useState<OrderStatus | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState<string>();
  const [courier, setCourier] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [transitioning, setTransitioning] = useState(false);

  // Internal notes state
  const [noteText, setNoteText] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  async function reloadOrder() {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("LOAD_FAILED");
      const json = (await res.json()) as {
        data?: { order: AdminOrderDetailDTO };
      };
      if (json.data?.order) {
        setOrder(json.data.order);
        setConflictBanner(false);
      }
    } catch {
      toast(t("errors.GENERIC"), "error");
    } finally {
      setRefreshing(false);
    }
  }

  async function copyText(value: string, message: string) {
    try {
      await navigator.clipboard.writeText(value);
      toast(message, "success");
    } catch {
      // Clipboard blocked cleanly.
    }
  }

  function openTransitionModal(toStatus: OrderStatus) {
    setPendingStatus(toStatus);
    setReason("");
    setReasonError(undefined);
    setCourier(order.tracking?.courier ?? "");
    setTrackingNumber(order.tracking?.trackingNumber ?? "");
  }

  async function submitTransition() {
    if (!pendingStatus) return;

    const needsReason = requiresTransitionReason(order.status, pendingStatus);
    if (needsReason && reason.trim().length < 3) {
      setReasonError(t("reasonRequiredError"));
      return;
    }

    setTransitioning(true);
    setReasonError(undefined);

    try {
      const res = await fetch(`/api/admin/orders/${order.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toStatus: pendingStatus,
          version: order.version,
          ...(reason.trim() ? { reason: reason.trim() } : {}),
          ...(pendingStatus === "shipped"
            ? {
                ...(courier.trim() ? { courier: courier.trim() } : {}),
                ...(trackingNumber.trim()
                  ? { trackingNumber: trackingNumber.trim() }
                  : {}),
              }
            : {}),
        }),
      });

      const json = (await res.json()) as {
        data?: { order: AdminOrderDetailDTO };
        error?: { code?: string };
      };

      if (!res.ok || !json.data?.order) {
        const code = json.error?.code;
        if (res.status === 409 || code === "VERSION_CONFLICT") {
          setConflictBanner(true);
          setPendingStatus(null);
          toast(t("errors.VERSION_CONFLICT"), "error");
          return;
        }
        if (
          code === "OWNER_REQUIRED_TO_CANCEL" ||
          code === "REASON_REQUIRED" ||
          code === "INVALID_TRANSITION"
        ) {
          toast(t(`errors.${code}`), "error");
        } else {
          toast(t("errors.GENERIC"), "error");
        }
        return;
      }

      setOrder(json.data.order);
      setConflictBanner(false);
      setPendingStatus(null);
      toast(t("statusUpdated"), "success");
    } catch {
      toast(t("errors.GENERIC"), "error");
    } finally {
      setTransitioning(false);
    }
  }

  async function handleAddNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = noteText.trim();
    if (!trimmed) return;

    setSavingNote(true);
    try {
      const res = await fetch(`/api/admin/orders/${order.id}/notes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });

      const json = (await res.json()) as {
        data?: { internalNotes: AdminOrderDetailDTO["internalNotes"] };
      };

      if (!res.ok || !json.data?.internalNotes) {
        toast(t("errors.GENERIC"), "error");
        return;
      }

      setOrder((prev) => ({
        ...prev,
        internalNotes: json.data!.internalNotes,
      }));
      setNoteText("");
      toast(t("noteAdded"), "success");
    } catch {
      toast(t("errors.GENERIC"), "error");
    } finally {
      setSavingNote(false);
    }
  }

  const governorateName = order.customer.governorateLabel
    ? localize(order.customer.governorateLabel, locale)
    : order.customer.governorate;

  const whatsappUrl = `https://wa.me/${toWhatsappDigits(order.customer.phone)}?text=${encodeURIComponent(
    t("whatsappMessage", {
      name: order.customer.name,
      orderNumber: order.orderNumber,
    }),
  )}`;

  const showOwnerCancelNotice =
    adminRole !== "owner" &&
    requiresOwnerToCancel(order.status) &&
    order.status !== "delivered" &&
    order.status !== "cancelled";

  return (
    <>
      <div className="mx-auto max-w-6xl space-y-8 print:hidden">
        {/* Top bar */}
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <Link
              href="/admin/orders"
              className="text-small text-gold-deep transition-colors hover:text-gold-deep"
            >
              ← {t("backToOrders")}
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <h1 dir="ltr" className="font-heading text-2xl text-gold-deep sm:text-3xl">
                {order.orderNumber}
              </h1>
              <OrderStatusBadge status={order.status} />
              <Badge variant="muted">{t("version", { version: order.version })}</Badge>
              {order.stockRestored && (
                <Badge variant="outline">{t("stockRestoredBadge")}</Badge>
              )}
            </div>
            <p className="text-small text-umber">
              {dateFmt.format(new Date(order.createdAt))}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void reloadOrder()}
              disabled={refreshing}
            >
              {t("reload")}
            </Button>
            <Button variant="primary" size="sm" onClick={() => window.print()}>
              {t("print")}
            </Button>
          </div>
        </header>

        {conflictBanner && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-4 border border-red-400/50 bg-red-400/10 px-5 py-4 text-sm text-red-800"
          >
            <p>{t("conflictBanner")}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void reloadOrder()}
              disabled={refreshing}
            >
              {t("reload")}
            </Button>
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
          {/* Left column: Items, Payment/Receipt, History */}
          <div className="space-y-8">
            {/* Items */}
            <Card>
              <CardHeader>
                <CardTitle>{t("itemsCard")}</CardTitle>
              </CardHeader>
              <CardBody className="divide-y divide-espresso/10 pb-6">
                {order.items.map((item, idx) => {
                  const itemName = localize(item.name, locale);
                  const variantDetails = [
                    item.variant?.size,
                    item.variant?.material && tm(item.variant.material as never),
                    item.variant?.color && tc(item.variant.color as never),
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <div
                      key={`${item.slug}-${idx}`}
                      className="space-y-4 py-5 first:pt-2 last:pb-0"
                    >
                      <div className="flex gap-4">
                        <div className="relative size-20 shrink-0 overflow-hidden border border-espresso/12">
                          <Image
                            src={item.image}
                            alt={itemName}
                            fill
                            unoptimized={isApiMediaUrl(item.image)}
                            sizes="80px"
                            className="object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="outline">#{idx + 1}</Badge>
                              <h3 className="text-base text-espresso">{itemName}</h3>
                            </div>
                            <span className="font-medium text-espresso">
                              {formatPrice(item.unitPrice * item.quantity, locale)}
                            </span>
                          </div>
                          {variantDetails && (
                            <p className="text-small text-umber">{variantDetails}</p>
                          )}
                          <p className="text-small text-espresso/75">
                            {t("qty", { count: item.quantity })} ·{" "}
                            {t("unitPrice", {
                              price: formatPrice(item.unitPrice, locale),
                            })}
                          </p>
                        </div>
                      </div>

                      {item.customization && (
                        <div className="border border-espresso/20 bg-canvas/60 p-4">
                          {item.customization.type === "text" ? (
                            <div className="space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-small text-gold-deep">
                                  {t("customTextLabel")}
                                </p>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() =>
                                    void copyText(
                                      item.customization?.type === "text"
                                        ? item.customization.text
                                        : "",
                                      t("customTextCopied"),
                                    )
                                  }
                                >
                                  {t("copyCustomText")}
                                </Button>
                              </div>
                              <p className="rounded-xl border border-espresso/12 bg-surface px-4 py-3 font-heading text-2xl text-gold-deep">
                                {item.customization.text}
                              </p>
                            </div>
                          ) : (
                            <div className="space-y-3">
                              <p className="text-small text-gold-deep">
                                {t("customPhotoLabel")}
                              </p>
                              {item.customization.mediaUnavailable ||
                              !item.customization.photoUrl ? (
                                <p className="text-small text-amber-800">
                                  {t("mediaUnavailable")}
                                </p>
                              ) : (
                                <div className="flex flex-wrap items-center justify-between gap-4">
                                  <MonogramPreview
                                    photo={item.customization.photoUrl}
                                    alt={itemName}
                                    className="max-w-44"
                                  />
                                  {item.customization.downloadUrl && (
                                    <a
                                      href={item.customization.downloadUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className={buttonStyles("outline", "sm")}
                                    >
                                      {t("downloadOriginal")}
                                    </a>
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </CardBody>
            </Card>

            {/* Payment & Receipt */}
            <Card>
              <CardHeader className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>{t("paymentCard")}</CardTitle>
                <Badge variant="gold">
                  {order.paymentMethod === "instapay"
                    ? tCheckout("instapay")
                    : tCheckout("vodafoneCash")}
                </Badge>
              </CardHeader>
              <CardBody className="space-y-4 pb-6">
                <div className="flex items-baseline justify-between border border-espresso/12 bg-canvas/50 px-4 py-3 text-sm">
                  <span className="text-espresso/80">{t("expectedTotal")}</span>
                  <span className="text-xl font-medium text-espresso">
                    {formatPrice(order.total, locale)}
                  </span>
                </div>

                <ReceiptViewer
                  present={order.receipt.present}
                  isPdf={order.receipt.isPdf}
                  url={order.receipt.url}
                  mediaUnavailable={order.receipt.mediaUnavailable}
                  onRefreshLinks={() => void reloadOrder()}
                  refreshing={refreshing}
                />

                {order.receiptHistory.length > 0 && (
                  <div className="space-y-3 border-t border-espresso/12 pt-4">
                    <h3 className="type-eyebrow">{t("receiptHistoryTitle")}</h3>
                    <ul className="space-y-3">
                      {order.receiptHistory.map((item, idx) => (
                        <li
                          key={`${item.replacedAt}-${idx}`}
                          className="space-y-2 border border-espresso/12 bg-canvas/50 p-3 text-small"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-espresso/85">
                              {t("replacedAtLabel", {
                                date: dateFmt.format(new Date(item.replacedAt)),
                              })}
                            </span>
                            {item.url && !item.mediaUnavailable ? (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={buttonStyles("outline", "sm")}
                              >
                                {item.isPdf ? t("openPdf") : t("openInNewTab")}
                              </a>
                            ) : (
                              <span className="text-amber-800">
                                {t("mediaUnavailable")}
                              </span>
                            )}
                          </div>
                          {item.rejectionReason && (
                            <p className="text-umber">
                              {t("rejectedReasonLabel", { reason: item.rejectionReason })}
                            </p>
                          )}
                          {!item.isPdf && item.url && !item.mediaUnavailable && (
                            /* Presigned private S3 URLs are short-lived and dynamic */
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={item.url}
                              alt={t("previousReceiptLabel")}
                              className="max-h-36 border border-espresso/12 object-contain"
                            />
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardBody>
            </Card>

            {/* Status history */}
            <Card>
              <CardHeader>
                <CardTitle>{t("historyCard")}</CardTitle>
              </CardHeader>
              <CardBody className="pb-6">
                {order.statusHistory.length === 0 ? (
                  <p className="text-sm text-umber">{t("historyEmpty")}</p>
                ) : (
                  <ol className="space-y-4 border-s border-espresso/20 ps-5">
                    {order.statusHistory.map((entry, idx) => (
                      <li key={idx} className="relative space-y-1">
                        <span
                          aria-hidden="true"
                          className="absolute -start-[26px] top-1.5 size-2.5 rounded-full border border-gold bg-gold"
                        />
                        <div className="flex flex-wrap items-center gap-2 text-sm">
                          {entry.fromStatus && (
                            <>
                              <OrderStatusBadge status={entry.fromStatus} />
                              <span
                                aria-hidden="true"
                                className="text-gold-deep rtl:rotate-180"
                              >
                                →
                              </span>
                            </>
                          )}
                          <OrderStatusBadge status={entry.status} />
                        </div>
                        <p className="text-small text-umber">
                          {entry.changedBy === "customer"
                            ? t("historyCustomer")
                            : (entry.changedByName ?? t("historySystem"))}{" "}
                          · {dateFmt.format(new Date(entry.changedAt))}
                        </p>
                        {entry.note && (
                          <p className="border border-espresso/12 bg-canvas/50 px-3 py-2 text-sm text-espresso/90">
                            {entry.note}
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </CardBody>
            </Card>
          </div>

          {/* Right column: Actions, Customer, Totals, Internal Notes */}
          <div className="space-y-8">
            {/* Status actions */}
            <Card>
              <CardHeader>
                <CardTitle>{t("actionsCard")}</CardTitle>
                <p className="mt-1 text-small text-umber">{t("actionsHint")}</p>
              </CardHeader>
              <CardBody className="space-y-3 pb-6">
                {order.allowedNextStatuses.length === 0 ? (
                  <p className="text-sm text-umber">{t("noActions")}</p>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    {order.allowedNextStatuses.map((nextStatus) => {
                      const variant =
                        nextStatus === "cancelled" ||
                        (order.status === "payment_review" &&
                          nextStatus === "pending_payment")
                          ? "outline"
                          : "primary";

                      return (
                        <Button
                          key={nextStatus}
                          variant={variant}
                          className={
                            nextStatus === "cancelled"
                              ? "w-full border-red-400/60 text-red-700 hover:border-red-700 hover:bg-red-400/10 hover:text-red-800"
                              : "w-full"
                          }
                          onClick={() => openTransitionModal(nextStatus)}
                        >
                          {t(`actions.${nextStatus}`)}
                        </Button>
                      );
                    })}
                  </div>
                )}

                {showOwnerCancelNotice && (
                  <p className="text-small text-umber">{t("ownerOnlyCancelNote")}</p>
                )}
              </CardBody>
            </Card>

            {/* Customer */}
            <Card>
              <CardHeader>
                <CardTitle>{t("customerCard")}</CardTitle>
              </CardHeader>
              <CardBody className="space-y-4 pb-6 text-sm">
                <div>
                  <p className="text-base text-espresso">{order.customer.name}</p>
                  {order.customer.email && (
                    <p dir="ltr" className="text-start text-small text-umber">
                      {order.customer.email}
                    </p>
                  )}
                </div>

                <div className="space-y-2 border border-espresso/12 bg-canvas/50 p-3">
                  <p dir="ltr" className="text-start text-base font-medium text-espresso">
                    {order.customer.phone}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void copyText(order.customer.phone, t("phoneCopied"))
                      }
                    >
                      {t("copyPhone")}
                    </Button>
                    <a
                      href={whatsappUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonStyles("primary", "sm")}
                    >
                      {t("openWhatsapp")}
                    </a>
                  </div>
                </div>

                <div>
                  <p className="text-small text-umber">{t("governorate")}</p>
                  <p className="text-espresso">{governorateName}</p>
                </div>

                <div>
                  <p className="text-small text-umber">{t("address")}</p>
                  <p className="text-espresso/90">{order.customer.address}</p>
                </div>

                {order.notes && (
                  <div>
                    <p className="text-small text-umber">{t("customerNotes")}</p>
                    <p className="mt-1 border border-espresso/12 bg-canvas/50 p-3 text-espresso/90">
                      {order.notes}
                    </p>
                  </div>
                )}

                {(order.tracking?.courier || order.tracking?.trackingNumber) && (
                  <div className="space-y-1 border border-espresso/12 bg-canvas/50 p-3">
                    {order.tracking.courier && (
                      <p>
                        <span className="text-small text-umber">
                          {tOrder("courier")}:{" "}
                        </span>
                        <span className="text-gold-deep">{order.tracking.courier}</span>
                      </p>
                    )}
                    {order.tracking.trackingNumber && (
                      <p>
                        <span className="text-small text-umber">
                          {tOrder("trackingNumber")}:{" "}
                        </span>
                        <span dir="ltr" className="font-medium text-espresso">
                          {order.tracking.trackingNumber}
                        </span>
                      </p>
                    )}
                  </div>
                )}
              </CardBody>
            </Card>

            {/* Totals */}
            <Card>
              <CardHeader>
                <CardTitle>{t("totalsCard")}</CardTitle>
              </CardHeader>
              <CardBody className="space-y-2 pb-6 text-sm">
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
              </CardBody>
            </Card>

            {/* Internal Notes */}
            <Card>
              <CardHeader>
                <CardTitle>{t("notesCard")}</CardTitle>
                <p className="mt-1 text-small text-umber">{t("notesInternalNotice")}</p>
              </CardHeader>
              <CardBody className="space-y-4 pb-6">
                <form onSubmit={handleAddNote} className="space-y-3">
                  <Textarea
                    rows={3}
                    placeholder={t("notePlaceholder")}
                    value={noteText}
                    onChange={(event) => setNoteText(event.target.value)}
                  />
                  <Button
                    type="submit"
                    variant="outline"
                    size="sm"
                    disabled={savingNote || noteText.trim().length === 0}
                  >
                    {savingNote ? t("addingNote") : t("addNote")}
                  </Button>
                </form>

                {order.internalNotes.length === 0 ? (
                  <p className="text-small text-umber">{t("notesEmpty")}</p>
                ) : (
                  <ul className="space-y-3 border-t border-espresso/12 pt-4">
                    {order.internalNotes.map((note) => (
                      <li
                        key={note.id}
                        className="space-y-1 border border-espresso/12 bg-canvas/50 p-3 text-sm"
                      >
                        <p className="text-espresso/90">{note.text}</p>
                        <p className="text-small text-umber">
                          {note.authorName} · {dateFmt.format(new Date(note.createdAt))}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </CardBody>
            </Card>
          </div>
        </div>

        {/* Status Transition Modal */}
        <Modal
          open={pendingStatus !== null}
          onClose={() => !transitioning && setPendingStatus(null)}
          title={t("confirmTitle")}
          closeLabel={tCommon("close")}
          footer={
            <>
              <Button
                variant="ghost"
                disabled={transitioning}
                onClick={() => setPendingStatus(null)}
              >
                {t("cancelAction")}
              </Button>
              <Button disabled={transitioning} onClick={() => void submitTransition()}>
                {transitioning ? t("updating") : t("confirmAction")}
              </Button>
            </>
          }
        >
          {pendingStatus && (
            <div className="space-y-4 text-sm">
              <p>
                {t("confirmTransitionText", {
                  orderNumber: order.orderNumber,
                  from: tOrder(`statuses.${order.status}`),
                  to: tOrder(`statuses.${pendingStatus}`),
                })}
              </p>

              {pendingStatus === "cancelled" && (
                <p className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-2 text-small text-amber-800">
                  {t("cancelStockWarning")}
                </p>
              )}

              {order.status === "payment_review" &&
                pendingStatus === "pending_payment" && (
                  <p className="border border-espresso/20 bg-canvas/60 px-3 py-2 text-small text-espresso/85">
                    {t("rejectionVisibleToCustomerNote")}
                  </p>
                )}

              {pendingStatus === "shipped" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Input
                    label={t("courierLabel")}
                    placeholder={t("courierPlaceholder")}
                    value={courier}
                    onChange={(event) => setCourier(event.target.value)}
                  />
                  <Input
                    dir="ltr"
                    className="text-start"
                    label={t("trackingLabel")}
                    placeholder={t("trackingPlaceholder")}
                    value={trackingNumber}
                    onChange={(event) => setTrackingNumber(event.target.value)}
                  />
                </div>
              )}

              <Textarea
                rows={3}
                label={
                  requiresTransitionReason(order.status, pendingStatus)
                    ? t("reasonRequiredLabel")
                    : t("reasonLabel")
                }
                placeholder={t("reasonPlaceholder")}
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value);
                  setReasonError(undefined);
                }}
                error={reasonError}
              />
            </div>
          )}
        </Modal>
      </div>

      {/* Print-only order packing sheet */}
      <PrintableOrderSheet order={order} />
    </>
  );
}
