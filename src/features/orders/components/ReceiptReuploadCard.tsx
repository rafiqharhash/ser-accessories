"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { ReceiptUploader } from "@/features/checkout/components/ReceiptUploader";
import { Button, Card, CardBody, CardHeader, CardTitle, useToast } from "@/components/ui";
import type { PublicOrderDTO } from "@/server/modules/orders/service";

export interface ReceiptReuploadCardProps {
  orderNumber: string;
  rejectionReason?: string;
  auth: { token?: string; phone?: string };
  onOrderUpdated: (order: PublicOrderDTO) => void;
}

export function ReceiptReuploadCard({
  orderNumber,
  rejectionReason,
  auth,
  onOrderUpdated,
}: ReceiptReuploadCardProps) {
  const t = useTranslations("Order.reupload");
  const { toast } = useToast();

  const [receiptKey, setReceiptKey] = useState<string>();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!receiptKey) {
      setError(t("missingReceipt"));
      return;
    }

    setSubmitting(true);
    setError(undefined);

    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(orderNumber)}/receipt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiptKey,
          ...(auth.token ? { token: auth.token } : {}),
          ...(auth.phone ? { phone: auth.phone } : {}),
        }),
      });

      const json = (await res.json()) as {
        data?: { order: PublicOrderDTO };
        error?: { code?: string };
      };

      if (res.ok && json.data?.order) {
        setReceiptKey(undefined);
        onOrderUpdated(json.data.order);
        toast(t("successToast"), "success");
        return;
      }

      if (res.status === 429) {
        setError(t("rateLimited"));
      } else if (res.status === 409) {
        setError(t("conflict"));
      } else {
        setError(t("genericError"));
      }
    } catch {
      setError(t("genericError"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card className="border-amber-400/50 bg-surface">
      <CardHeader className="space-y-2">
        <p className="type-eyebrow text-amber-800">{t("eyebrow")}</p>
        <CardTitle className="text-xl text-espresso">{t("title")}</CardTitle>
      </CardHeader>
      <CardBody className="space-y-5 pb-6">
        <div
          role="alert"
          className="rounded-lg border border-amber-400/40 bg-amber-400/10 px-4 py-3 text-sm text-amber-900"
        >
          <p className="font-medium text-amber-800">{t("reasonLabel")}</p>
          <p className="mt-1 text-espresso/90">
            {rejectionReason ? rejectionReason : t("defaultReason")}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <ReceiptUploader
            receiptKey={receiptKey}
            onChange={(key) => {
              setReceiptKey(key);
              setError(undefined);
            }}
            error={error}
          />

          <Button type="submit" size="lg" disabled={submitting || !receiptKey}>
            {submitting ? t("submitting") : t("submit")}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
