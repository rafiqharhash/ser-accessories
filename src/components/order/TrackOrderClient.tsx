"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button, Card, CardBody, Input } from "@/components/ui";
import type { PublicOrderDTO } from "@/lib/orders/service";
import { trackOrderSchema } from "@/lib/schemas/checkout";
import { PublicOrderView } from "./PublicOrderView";
import { ReceiptReuploadCard } from "./ReceiptReuploadCard";

export function TrackOrderClient() {
  const t = useTranslations("Track");
  const tValidation = useTranslations("Checkout.validation");

  const [orderNumber, setOrderNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<PublicOrderDTO | null>(null);
  const [verifiedPhone, setVerifiedPhone] = useState<string>("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(undefined);

    const parsed = trackOrderSchema.safeParse({ orderNumber, phone });
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      if (firstIssue?.message === "INVALID_PHONE") {
        setError(tValidation("INVALID_PHONE"));
      } else {
        setError(t("notFound"));
      }
      return;
    }

    setLoading(true);
    try {
      const response = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderNumber, phone }),
      });

      const json = (await response.json()) as {
        data?: { order: PublicOrderDTO };
      };

      if (response.ok && json.data?.order) {
        setOrder(json.data.order);
        setVerifiedPhone(parsed.data.phone);
        return;
      }

      setOrder(null);
      if (response.status === 429) {
        setError(t("rateLimited"));
      } else if (response.status === 404 || response.status === 400) {
        setError(t("notFound"));
      } else {
        setError(t("genericError"));
      }
    } catch {
      setOrder(null);
      setError(t("genericError"));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-6 py-14">
      <header className="mb-10 max-w-xl">
        <p className="mb-3 type-eyebrow text-gold">{t("eyebrow")}</p>
        <h1 className="mb-3 text-section font-bold">{t("title")}</h1>
        <p className="text-body text-cream/80">{t("subtitle")}</p>
      </header>

      <Card className="mb-10">
        <CardBody className="py-6">
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <Input
                dir="ltr"
                className="text-start uppercase"
                autoComplete="off"
                autoCapitalize="characters"
                label={t("orderNumberLabel")}
                placeholder={t("orderNumberPlaceholder")}
                value={orderNumber}
                onChange={(event) => {
                  setOrderNumber(event.target.value);
                  setError(undefined);
                }}
                required
              />
              <Input
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                dir="ltr"
                className="text-start"
                label={t("phoneLabel")}
                placeholder={t("phonePlaceholder")}
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  setError(undefined);
                }}
                required
              />
            </div>

            {error && (
              <div
                role="alert"
                className="border border-red-400/50 bg-red-400/10 px-4 py-3 text-sm text-red-200"
              >
                {error}
              </div>
            )}

            <Button type="submit" size="lg" disabled={loading}>
              {loading ? t("submitting") : t("submit")}
            </Button>
          </form>
        </CardBody>
      </Card>

      {order && (
        <div className="space-y-8">
          {order.status === "pending_payment" && verifiedPhone && (
            <ReceiptReuploadCard
              orderNumber={order.orderNumber}
              rejectionReason={order.rejectionReason}
              auth={{ phone: verifiedPhone }}
              onOrderUpdated={setOrder}
            />
          )}
          <PublicOrderView order={order} />
        </div>
      )}
    </div>
  );
}
