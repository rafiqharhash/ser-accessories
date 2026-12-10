"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button, Card, CardBody, Input, useToast } from "@/components/ui";
import type { AdminShippingZoneDTO } from "@/server/modules/shipping/admin-service";
import { localize } from "@/shared/utils/format";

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
        <p className="mb-2 type-eyebrow">{t("eyebrow")}</p>
        <h1 className="text-section font-bold">{t("title")}</h1>
        <p className="mt-1 text-base text-espresso/70">{t("subtitle")}</p>
      </header>

      <Card>
        <CardBody className="flex flex-wrap items-end justify-between gap-4 py-4">
          <div className="flex items-center gap-4">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-espresso">
              <input
                type="checkbox"
                checked={allSelected}
                onChange={toggleAll}
                className="size-4 accent-espresso"
              />
              {t("selectAll")}
            </label>
            {selectedIds.size > 0 && (
              <span className="text-small text-gold-deep">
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

      <div className="overflow-x-auto rounded-xl border border-espresso/12 bg-surface">
        <table className="w-full text-start text-sm">
          <thead className="border-b border-espresso/12 bg-canvas/60 text-small text-gold-deep">
            <tr>
              <th className="w-10 px-4 py-3 text-start">
                <span className="sr-only">{t("selectAll")}</span>
              </th>
              <th className="px-4 py-3 text-start font-medium">{t("colGovernorate")}</th>
              <th className="px-4 py-3 text-start font-medium">{t("colFee")}</th>
              <th className="px-4 py-3 text-start font-medium">{t("colActive")}</th>
              <th className="px-4 py-3 text-end font-medium">{t("colActions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-espresso/10">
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
                      className="size-4 accent-espresso"
                    />
                  </td>
                  <td className="px-4 py-3 text-espresso">
                    {localize(zone.governorate, locale)}
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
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
                      className="w-28 border border-espresso/20 bg-canvas px-3 py-1.5 text-sm text-espresso focus:border-gold focus:outline-none"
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
                      className="size-4 accent-espresso"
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
