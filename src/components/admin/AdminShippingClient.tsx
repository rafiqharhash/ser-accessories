"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Card, CardBody, Input, useToast } from "@/components/ui";
import type { AdminShippingZoneDTO } from "@/lib/admin/shipping-service";
import { localize } from "@/lib/format";

export function AdminShippingClient({
  initialZones,
}: {
  initialZones: AdminShippingZoneDTO[];
}) {
  const t = useTranslations("Admin.shipping");
  const locale = useLocale();
  const { toast } = useToast();

  const [zones, setZones] = useState(initialZones);
  const [drafts, setDrafts] = useState<Record<string, { fee: string; active: boolean }>>(
    {},
  );
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkFee, setBulkFee] = useState("");
  const [savingId, setSavingId] = useState<string | null>(null);
  const [bulkSaving, setBulkSaving] = useState(false);

  const allSelected = zones.length > 0 && selectedIds.size === zones.length;

  function toggleAll() {
    if (allSelected) setSelectedIds(new Set());
    else setSelectedIds(new Set(zones.map((z) => z.id)));
  }

  function toggleOne(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function getDraft(zone: AdminShippingZoneDTO) {
    return drafts[zone.id] ?? { fee: String(zone.fee), active: zone.active };
  }

  async function saveZone(zone: AdminShippingZoneDTO) {
    const draft = getDraft(zone);
    const fee = Number(draft.fee);
    if (!Number.isFinite(fee) || fee < 0) {
      toast(t("error"), "error");
      return;
    }

    setSavingId(zone.id);
    try {
      const res = await fetch(`/api/admin/shipping/${zone.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fee,
          active: draft.active,
          version: zone.version,
        }),
      });
      const json = (await res.json()) as {
        data?: { zone: AdminShippingZoneDTO };
      };
      if (!res.ok || !json.data?.zone) {
        toast(t("error"), "error");
        return;
      }

      setZones((prev) => prev.map((z) => (z.id === zone.id ? json.data!.zone : z)));
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[zone.id];
        return next;
      });
      toast(t("saved"), "success");
    } catch {
      toast(t("error"), "error");
    } finally {
      setSavingId(null);
    }
  }

  async function applyBulk() {
    const fee = Number(bulkFee);
    if (selectedIds.size === 0 || !Number.isFinite(fee) || fee < 0) {
      toast(t("error"), "error");
      return;
    }

    setBulkSaving(true);
    try {
      const res = await fetch("/api/admin/shipping/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: Array.from(selectedIds), fee }),
      });
      const json = (await res.json()) as {
        data?: { zones: AdminShippingZoneDTO[] };
      };
      if (!res.ok || !json.data?.zones) {
        toast(t("error"), "error");
        return;
      }

      setZones(json.data.zones);
      setDrafts({});
      setSelectedIds(new Set());
      setBulkFee("");
      toast(t("bulkSaved"), "success");
    } catch {
      toast(t("error"), "error");
    } finally {
      setBulkSaving(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header>
        <p className="mb-2 type-eyebrow text-gold">{t("eyebrow")}</p>
        <h1 className="text-section font-bold">{t("title")}</h1>
        <p className="mt-1 text-base text-cream/70">{t("subtitle")}</p>
      </header>

      <Card>
        <CardBody className="flex flex-wrap items-end justify-between gap-4 py-4">
          <div className="flex items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-cream">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                className="size-4 accent-gold"
              />
              {t("selectAll")}
            </label>
            {selectedIds.size > 0 && (
              <span className="text-small text-gold-light">
                {t("selectedCount", { count: selectedIds.size })}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="w-40">
              <Input
                type="number"
                dir="ltr"
                min={0}
                label={t("bulkFeeLabel")}
                value={bulkFee}
                onChange={(e) => setBulkFee(e.target.value)}
              />
            </div>
            <Button
              variant="outline"
              disabled={selectedIds.size === 0 || bulkFee.trim() === "" || bulkSaving}
              onClick={() => void applyBulk()}
            >
              {bulkSaving ? t("applyingBulk") : t("applyBulk")}
            </Button>
          </div>
        </CardBody>
      </Card>

      {/* Mobile stacked cards */}
      <ul className="space-y-3 md:hidden">
        {zones.map((zone) => {
          const draft = getDraft(zone);
          const dirty = draft.fee !== String(zone.fee) || draft.active !== zone.active;
          const label = localize(zone.governorate, locale);

          return (
            <li key={zone.id}>
              <Card>
                <CardBody className="space-y-3 py-4">
                  <div className="flex items-center justify-between gap-3">
                    <label className="flex min-h-11 flex-1 cursor-pointer items-center gap-3 text-cream">
                      <input
                        type="checkbox"
                        checked={selectedIds.has(zone.id)}
                        onChange={() => toggleOne(zone.id)}
                        aria-label={label}
                        className="size-5 shrink-0 accent-gold"
                      />
                      <span className="font-heading text-product text-cream">
                        {label}
                      </span>
                    </label>
                    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-small text-gold-light">
                      <input
                        type="checkbox"
                        checked={draft.active}
                        aria-label={`${t("colActive")} ${label}`}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [zone.id]: { ...draft, active: e.target.checked },
                          }))
                        }
                        className="size-5 accent-gold"
                      />
                      <span>{t("colActive")}</span>
                    </label>
                  </div>

                  <div className="flex items-center justify-between gap-3 border-t border-gold/15 pt-3">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      dir="ltr"
                      aria-label={`${t("colFee")} ${label}`}
                      value={draft.fee}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [zone.id]: { ...draft, fee: e.target.value },
                        }))
                      }
                      className="min-h-11 w-32 border border-gold/30 bg-ink px-3 py-2 text-base text-cream focus:border-gold focus:outline-none"
                    />
                    <Button
                      variant={dirty ? "primary" : "outline"}
                      size="sm"
                      disabled={!dirty || savingId === zone.id}
                      onClick={() => void saveZone(zone)}
                    >
                      {t("save")}
                    </Button>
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
              <th className="w-10 px-4 py-3 text-start">
                <span className="sr-only">{t("selectAll")}</span>
              </th>
              <th className="px-4 py-3 text-start font-heading">{t("colGovernorate")}</th>
              <th className="px-4 py-3 text-start font-heading">{t("colFee")}</th>
              <th className="px-4 py-3 text-start font-heading">{t("colActive")}</th>
              <th className="px-4 py-3 text-end font-heading">{t("colActions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gold/15">
            {zones.map((zone) => {
              const draft = getDraft(zone);
              const dirty =
                draft.fee !== String(zone.fee) || draft.active !== zone.active;

              return (
                <tr key={zone.id} className="hover:bg-gold/5">
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(zone.id)}
                      onChange={() => toggleOne(zone.id)}
                      aria-label={localize(zone.governorate, locale)}
                      className="size-5 accent-gold"
                    />
                  </td>
                  <td className="px-4 py-3 text-cream">
                    {localize(zone.governorate, locale)}
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={0}
                      dir="ltr"
                      aria-label={`${t("colFee")} ${localize(zone.governorate, locale)}`}
                      value={draft.fee}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [zone.id]: { ...draft, fee: e.target.value },
                        }))
                      }
                      className="min-h-11 w-28 border border-gold/30 bg-ink px-3 py-1.5 text-base text-cream focus:border-gold focus:outline-none"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="checkbox"
                      checked={draft.active}
                      aria-label={`${t("colActive")} ${localize(zone.governorate, locale)}`}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [zone.id]: { ...draft, active: e.target.checked },
                        }))
                      }
                      className="size-5 accent-gold"
                    />
                  </td>
                  <td className="px-4 py-3 text-end">
                    <Button
                      variant={dirty ? "primary" : "outline"}
                      size="sm"
                      disabled={!dirty || savingId === zone.id}
                      onClick={() => void saveZone(zone)}
                    >
                      {t("save")}
                    </Button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
