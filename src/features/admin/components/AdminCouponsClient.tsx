"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Badge,
  Button,
  Card,
  CardBody,
  Input,
  Modal,
  Select,
  useToast,
} from "@/components/ui";
import type { AdminCouponDTO } from "@/server/modules/coupons/admin-service";
import { formatPrice } from "@/shared/utils/format";
import { couponInputSchema } from "@/shared/schemas/admin-catalog";
import type { CouponType } from "@/server/db/models/Coupon";

export function AdminCouponsClient({
  initialCoupons,
}: {
  initialCoupons: AdminCouponDTO[];
}) {
  const t = useTranslations("Admin.coupons");
  const tCommon = useTranslations("Common");
  const locale = useLocale();
  const { toast } = useToast();

  const [coupons, setCoupons] = useState(initialCoupons);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCouponDTO | null>(null);
  const [pendingDelete, setPendingDelete] = useState<AdminCouponDTO | null>(null);

  const [code, setCode] = useState("");
  const [type, setType] = useState<CouponType>("percent");
  const [value, setValue] = useState("");
  const [minSubtotal, setMinSubtotal] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string>();

  function openCreate() {
    setEditing(null);
    setCode("");
    setType("percent");
    setValue("10");
    setMinSubtotal("");
    setExpiresAt("");
    setUsageLimit("");
    setActive(true);
    setFormError(undefined);
    setModalOpen(true);
  }

  function openEdit(coupon: AdminCouponDTO) {
    setEditing(coupon);
    setCode(coupon.code);
    setType(coupon.type);
    setValue(String(coupon.value));
    setMinSubtotal(coupon.minSubtotal !== undefined ? String(coupon.minSubtotal) : "");
    setExpiresAt(coupon.expiresAt ? coupon.expiresAt.slice(0, 10) : "");
    setUsageLimit(coupon.usageLimit !== undefined ? String(coupon.usageLimit) : "");
    setActive(coupon.active);
    setFormError(undefined);
    setModalOpen(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(undefined);

    const payload = {
      code: code.trim().toUpperCase(),
      type,
      value: Number(value),
      minSubtotal: minSubtotal.trim() ? Number(minSubtotal) : null,
      expiresAt: expiresAt.trim() || null,
      usageLimit: usageLimit.trim() ? Number(usageLimit) : null,
      active,
    };

    const parsed = couponInputSchema.safeParse(payload);
    if (!parsed.success) {
      setFormError(t("errors.GENERIC"));
      return;
    }

    setSaving(true);
    try {
      const endpoint = editing
        ? `/api/admin/coupons/${editing.id}`
        : "/api/admin/coupons";
      const method = editing ? "PATCH" : "POST";
      const body = editing ? { ...parsed.data, version: editing.version } : parsed.data;

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const json = (await res.json()) as {
        data?: { coupon: AdminCouponDTO };
        error?: { code?: string };
      };

      if (!res.ok || !json.data?.coupon) {
        const errCode = json.error?.code;
        if (errCode === "COUPON_CODE_EXISTS" || errCode === "VERSION_CONFLICT") {
          setFormError(t(`errors.${errCode}`));
        } else {
          setFormError(t("errors.GENERIC"));
        }
        return;
      }

      if (editing) {
        setCoupons((prev) =>
          prev.map((c) => (c.id === editing.id ? json.data!.coupon : c)),
        );
      } else {
        setCoupons((prev) => [json.data!.coupon, ...prev]);
      }

      setModalOpen(false);
      toast(t("savedToast"), "success");
    } catch {
      setFormError(t("errors.GENERIC"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!pendingDelete) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/coupons/${pendingDelete.id}`, {
        method: "DELETE",
      });
      const json = (await res.json()) as { error?: { code?: string } };
      if (!res.ok) {
        const errCode = json.error?.code;
        toast(
          errCode === "COUPON_ALREADY_USED"
            ? t("errors.COUPON_ALREADY_USED")
            : t("errors.GENERIC"),
          "error",
        );
        return;
      }

      setCoupons((prev) => prev.filter((c) => c.id !== pendingDelete.id));
      setPendingDelete(null);
      toast(t("deletedToast"), "success");
    } catch {
      toast(t("errors.GENERIC"), "error");
    } finally {
      setSaving(false);
    }
  }

  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", {
    dateStyle: "medium",
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 type-eyebrow">{t("eyebrow")}</p>
          <h1 className="text-section font-bold">{t("title")}</h1>
          <p className="mt-1 text-base text-espresso/70">{t("subtitle")}</p>
        </div>
        <Button onClick={openCreate}>{t("newCoupon")}</Button>
      </header>

      {coupons.length === 0 ? (
        <Card>
          <CardBody className="space-y-3 py-14 text-center">
            <h2 className="text-lg text-gold-deep">{t("emptyTitle")}</h2>
            <p className="text-sm text-espresso/70">{t("emptyText")}</p>
            <Button variant="outline" size="sm" onClick={openCreate}>
              {t("newCoupon")}
            </Button>
          </CardBody>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-espresso/12 bg-surface">
          <table className="w-full text-start text-sm">
            <thead className="border-b border-espresso/12 bg-canvas/60 text-small text-gold-deep">
              <tr>
                <th className="px-4 py-3 text-start font-medium">{t("colCode")}</th>
                <th className="px-4 py-3 text-start font-medium">{t("colDiscount")}</th>
                <th className="px-4 py-3 text-start font-medium">{t("colMin")}</th>
                <th className="px-4 py-3 text-start font-medium">{t("colUsage")}</th>
                <th className="px-4 py-3 text-start font-medium">{t("colExpires")}</th>
                <th className="px-4 py-3 text-start font-medium">{t("colStatus")}</th>
                <th className="px-4 py-3 text-end font-medium">{t("colActions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-espresso/10">
              {coupons.map((coupon) => (
                <tr key={coupon.id} className="hover:bg-gold/5">
                  <td
                    dir="ltr"
                    className="px-4 py-3 text-start font-medium text-espresso"
                  >
                    {coupon.code}
                  </td>
                  <td className="px-4 py-3 text-espresso">
                    {coupon.type === "percent"
                      ? `${coupon.value}%`
                      : formatPrice(coupon.value, locale)}
                  </td>
                  <td className="px-4 py-3 text-espresso/80">
                    {coupon.minSubtotal !== undefined
                      ? formatPrice(coupon.minSubtotal, locale)
                      : "—"}
                  </td>
                  <td className="px-4 py-3 text-espresso/85">
                    {coupon.usedCount} /{" "}
                    {coupon.usageLimit !== undefined ? coupon.usageLimit : t("unlimited")}
                  </td>
                  <td className="px-4 py-3 text-small text-umber">
                    {coupon.expiresAt
                      ? dateFmt.format(new Date(coupon.expiresAt))
                      : t("noExpiry")}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={coupon.active ? "success" : "muted"}>
                      {coupon.active ? t("active") : t("inactive")}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-end">
                    <div className="inline-flex flex-wrap justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(coupon)}
                      >
                        {t("edit")}
                      </Button>
                      {coupon.usedCount > 0 ? (
                        <span className="self-center text-small text-umber">
                          {t("usedDeleteHint")}
                        </span>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-700"
                          onClick={() => setPendingDelete(coupon)}
                        >
                          {t("delete")}
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        closeLabel={tCommon("close")}
        title={editing ? t("editCoupon") : t("newCoupon")}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <p
              role="alert"
              className="rounded-lg border border-red-400/50 bg-red-400/10 px-3 py-2 text-small text-red-800"
            >
              {formError}
            </p>
          )}

          <Input
            dir="ltr"
            className="text-start uppercase"
            label={t("codeLabel")}
            placeholder={t("codePlaceholder")}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            required
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label={t("typeLabel")}
              value={type}
              onChange={(e) => setType(e.target.value as CouponType)}
              options={[
                { value: "percent", label: t("typePercent") },
                { value: "fixed", label: t("typeFixed") },
              ]}
            />
            <Input
              type="number"
              dir="ltr"
              min={1}
              max={type === "percent" ? 100 : undefined}
              label={t("valueLabel")}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              type="number"
              dir="ltr"
              min={0}
              label={t("minSubtotalLabel")}
              value={minSubtotal}
              onChange={(e) => setMinSubtotal(e.target.value)}
            />
            <Input
              type="number"
              dir="ltr"
              min={1}
              label={t("usageLimitLabel")}
              value={usageLimit}
              onChange={(e) => setUsageLimit(e.target.value)}
            />
          </div>

          <Input
            type="date"
            dir="ltr"
            label={t("expiresAtLabel")}
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
          />

          <label className="flex cursor-pointer items-center gap-2 text-sm text-espresso">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="size-4 accent-espresso"
            />
            {t("activeLabel")}
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" disabled={saving} onClick={() => setModalOpen(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? t("saving") : t("save")}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={pendingDelete !== null}
        onClose={() => !saving && setPendingDelete(null)}
        closeLabel={tCommon("close")}
        title={t("confirmDeleteTitle")}
        footer={
          <>
            <Button
              variant="ghost"
              disabled={saving}
              onClick={() => setPendingDelete(null)}
            >
              {t("cancel")}
            </Button>
            <Button disabled={saving} onClick={() => void handleDelete()}>
              {t("confirmDeleteButton")}
            </Button>
          </>
        }
      >
        {pendingDelete && (
          <p className="text-sm">
            {t("confirmDeleteText", { code: pendingDelete.code })}
          </p>
        )}
      </Modal>
    </div>
  );
}
