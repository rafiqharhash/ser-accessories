"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import {
  Button,
  Card,
  CardBody,
  CardHeader,
  CardTitle,
  Input,
  Modal,
  useToast,
} from "@/components/ui";
import type { AdminSettingsDTO } from "@/server/modules/settings/admin-service";
import { settingsUpdateSchema } from "@/shared/schemas/admin-catalog";

export function AdminSettingsClient({
  initialSettings,
}: {
  initialSettings: AdminSettingsDTO;
}) {
  const t = useTranslations("Admin.settings");
  const tCommon = useTranslations("Common");
  const { toast } = useToast();

  const [version, setVersion] = useState(initialSettings.version);
  const [conflictBanner, setConflictBanner] = useState(false);

  const [instapayHandle, setInstapayHandle] = useState(initialSettings.instapayHandle);
  const [vodafoneCashNumber, setVodafoneCashNumber] = useState(
    initialSettings.vodafoneCashNumber,
  );
  const [whatsappNumber, setWhatsappNumber] = useState(initialSettings.whatsappNumber);
  const [contactEmail, setContactEmail] = useState(initialSettings.contactEmail);
  const [freeShippingThreshold, setFreeShippingThreshold] = useState(
    initialSettings.freeShippingThreshold !== undefined
      ? String(initialSettings.freeShippingThreshold)
      : "",
  );
  const [staleOrderExpiryHours, setStaleOrderExpiryHours] = useState(
    String(initialSettings.staleOrderExpiryHours ?? 72),
  );
  const [storeNameEn, setStoreNameEn] = useState(initialSettings.storeName.en);
  const [storeNameAr, setStoreNameAr] = useState(initialSettings.storeName.ar);
  const [announcementEn, setAnnouncementEn] = useState(
    initialSettings.announcementBar.en,
  );
  const [announcementAr, setAnnouncementAr] = useState(
    initialSettings.announcementBar.ar,
  );

  const [saving, setSaving] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string>();
  const [runningExpiry, setRunningExpiry] = useState(false);

  // Test data reset modal
  const [resetOpen, setResetOpen] = useState(false);
  const [resetInput, setResetInput] = useState("");
  const [resetting, setResetting] = useState(false);

  async function reloadSettings() {
    const res = await fetch("/api/admin/settings", { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as { data?: { settings: AdminSettingsDTO } };
    const s = json.data?.settings;
    if (!s) return;

    setVersion(s.version);
    setInstapayHandle(s.instapayHandle);
    setVodafoneCashNumber(s.vodafoneCashNumber);
    setWhatsappNumber(s.whatsappNumber);
    setContactEmail(s.contactEmail);
    setFreeShippingThreshold(
      s.freeShippingThreshold !== undefined ? String(s.freeShippingThreshold) : "",
    );
    setStaleOrderExpiryHours(String(s.staleOrderExpiryHours ?? 72));
    setStoreNameEn(s.storeName.en);
    setStoreNameAr(s.storeName.ar);
    setAnnouncementEn(s.announcementBar.en);
    setAnnouncementAr(s.announcementBar.ar);
    setConflictBanner(false);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorBanner(undefined);

    const payload = {
      instapayHandle: instapayHandle.trim(),
      vodafoneCashNumber: vodafoneCashNumber.trim(),
      whatsappNumber: whatsappNumber.trim(),
      contactEmail: contactEmail.trim(),
      freeShippingThreshold: freeShippingThreshold.trim()
        ? Number(freeShippingThreshold)
        : null,
      staleOrderExpiryHours: Number(staleOrderExpiryHours || 72),
      storeName: { ar: storeNameAr.trim(), en: storeNameEn.trim() },
      announcementBar: { ar: announcementAr.trim(), en: announcementEn.trim() },
      version,
    };

    const parsed = settingsUpdateSchema.safeParse(payload);
    if (!parsed.success) {
      setErrorBanner(t("error"));
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const json = (await res.json()) as {
        data?: { settings: AdminSettingsDTO };
        error?: { code?: string };
      };
      if (!res.ok || !json.data?.settings) {
        if (res.status === 409 && json.error?.code === "VERSION_CONFLICT") {
          setConflictBanner(true);
        }
        setErrorBanner(t("error"));
        return;
      }

      setVersion(json.data.settings.version);
      setWhatsappNumber(json.data.settings.whatsappNumber);
      setVodafoneCashNumber(json.data.settings.vodafoneCashNumber);
      setStaleOrderExpiryHours(String(json.data.settings.staleOrderExpiryHours));
      setConflictBanner(false);
      toast(t("savedToast"), "success");
    } catch {
      setErrorBanner(t("error"));
    } finally {
      setSaving(false);
    }
  }

  async function handleRunExpiry() {
    setRunningExpiry(true);
    try {
      const res = await fetch("/api/admin/orders/expire", { method: "POST" });
      const json = (await res.json()) as {
        data?: { scanned: number; expired: number; cutoffHours: number };
      };
      if (!res.ok || !json.data) {
        toast(t("error"), "error");
        return;
      }
      toast(
        t("expiryDone", {
          expired: json.data.expired,
          scanned: json.data.scanned,
        }),
        "success",
      );
    } catch {
      toast(t("error"), "error");
    } finally {
      setRunningExpiry(false);
    }
  }

  async function handleResetTestData() {
    if (resetInput.trim() !== "RESET") return;
    setResetting(true);
    try {
      const res = await fetch("/api/admin/test-data/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: "RESET" }),
      });
      const json = (await res.json()) as {
        data?: { deletedOrders: number; deletedS3Objects: number };
      };
      if (!res.ok || !json.data) {
        toast(t("error"), "error");
        return;
      }

      setResetOpen(false);
      setResetInput("");
      toast(
        t("resetDone", {
          orders: json.data.deletedOrders,
          files: json.data.deletedS3Objects,
        }),
        "success",
      );
    } catch {
      toast(t("error"), "error");
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <header>
        <p className="mb-2 type-eyebrow">{t("eyebrow")}</p>
        <h1 className="text-section font-bold">{t("title")}</h1>
        <p className="mt-1 text-base text-espresso/70">{t("subtitle")}</p>
      </header>

      {conflictBanner && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-4 border border-red-400/50 bg-red-400/10 px-5 py-4 text-sm text-red-800"
        >
          <p>{t("conflictBanner")}</p>
          <Button variant="outline" size="sm" onClick={() => void reloadSettings()}>
            {t("reload")}
          </Button>
        </div>
      )}

      {errorBanner && (
        <div
          role="alert"
          className="rounded-lg border border-red-400/50 bg-red-400/10 px-4 py-3 text-sm text-red-800"
        >
          {errorBanner}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-8">
        <Card>
          <CardHeader>
            <CardTitle>{t("paymentCard")}</CardTitle>
          </CardHeader>
          <CardBody className="grid gap-4 pb-6 sm:grid-cols-2">
            <Input
              dir="ltr"
              className="text-start"
              label={t("instapayLabel")}
              value={instapayHandle}
              onChange={(e) => setInstapayHandle(e.target.value)}
              required
            />
            <Input
              dir="ltr"
              className="text-start"
              label={t("vodafoneLabel")}
              value={vodafoneCashNumber}
              onChange={(e) => setVodafoneCashNumber(e.target.value)}
              required
            />
            <Input
              dir="ltr"
              className="text-start"
              label={t("whatsappLabel")}
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              required
            />
            <Input
              type="email"
              dir="ltr"
              className="text-start"
              label={t("emailLabel")}
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              required
            />
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("shippingCard")}</CardTitle>
          </CardHeader>
          <CardBody className="space-y-4 pb-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                type="number"
                dir="ltr"
                min={0}
                label={t("freeShippingLabel")}
                value={freeShippingThreshold}
                onChange={(e) => setFreeShippingThreshold(e.target.value)}
              />
              <Input
                type="number"
                dir="ltr"
                min={1}
                max={720}
                label={t("expiryHoursLabel")}
                value={staleOrderExpiryHours}
                onChange={(e) => setStaleOrderExpiryHours(e.target.value)}
                required
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t("storeNameEn")}
                value={storeNameEn}
                onChange={(e) => setStoreNameEn(e.target.value)}
              />
              <Input
                label={t("storeNameAr")}
                value={storeNameAr}
                onChange={(e) => setStoreNameAr(e.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label={t("announcementEn")}
                value={announcementEn}
                onChange={(e) => setAnnouncementEn(e.target.value)}
              />
              <Input
                label={t("announcementAr")}
                value={announcementAr}
                onChange={(e) => setAnnouncementAr(e.target.value)}
              />
            </div>
          </CardBody>
        </Card>

        <Button type="submit" size="lg" disabled={saving}>
          {saving ? t("saving") : t("save")}
        </Button>
      </form>

      <Card>
        <CardHeader>
          <CardTitle>{t("expiryCard")}</CardTitle>
        </CardHeader>
        <CardBody className="space-y-4 pb-6">
          <p className="text-sm text-espresso/80">{t("expiryHoursHint")}</p>
          <Button
            type="button"
            variant="outline"
            disabled={runningExpiry}
            onClick={() => void handleRunExpiry()}
          >
            {runningExpiry ? t("runningExpiry") : t("runExpiryButton")}
          </Button>
        </CardBody>
      </Card>

      {initialSettings.allowTestDataReset && (
        <Card className="border-red-400/40">
          <CardHeader>
            <CardTitle className="text-red-700">{t("dangerCard")}</CardTitle>
          </CardHeader>
          <CardBody className="space-y-4 pb-6">
            <p className="text-sm text-espresso/80">{t("dangerText")}</p>
            <Button
              variant="outline"
              onClick={() => {
                setResetInput("");
                setResetOpen(true);
              }}
              className="border-red-400/60 text-red-700 hover:border-red-700 hover:bg-red-400/10"
            >
              {t("resetButton")}
            </Button>
          </CardBody>
        </Card>
      )}

      <Modal
        open={resetOpen}
        onClose={() => !resetting && setResetOpen(false)}
        closeLabel={tCommon("close")}
        title={t("resetModalTitle")}
        footer={
          <>
            <Button
              variant="ghost"
              disabled={resetting}
              onClick={() => setResetOpen(false)}
            >
              {tCommon("close")}
            </Button>
            <Button
              disabled={resetting || resetInput.trim() !== "RESET"}
              onClick={() => void handleResetTestData()}
            >
              {resetting ? t("resetting") : t("resetConfirmButton")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-red-800">{t("resetModalWarning")}</p>
          <Input
            dir="ltr"
            className="text-start uppercase"
            label={t("resetInputLabel")}
            value={resetInput}
            onChange={(e) => setResetInput(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}
