"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { buttonStyles } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatPrice } from "@/lib/format";
import type { PublicOrderDTO } from "@/lib/orders/service";
import { PublicOrderView } from "./PublicOrderView";
import { ReceiptReuploadCard } from "./ReceiptReuploadCard";

export interface OrderConfirmationClientProps {
  initialOrder: PublicOrderDTO;
  token?: string;
  whatsappNumber?: string;
}

export function OrderConfirmationClient({
  initialOrder,
  token,
  whatsappNumber,
}: OrderConfirmationClientProps) {
  const t = useTranslations("Order");
  const locale = useLocale();
  const [order, setOrder] = useState<PublicOrderDTO>(initialOrder);

  const whatsappDigits = whatsappNumber?.replace(/\D/g, "");
  const whatsappMessage = t("whatsappMessage", {
    orderNumber: order.orderNumber,
    total: formatPrice(order.total, locale),
  });
  const whatsappUrl = whatsappDigits
    ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(whatsappMessage)}`
    : null;

  return (
    <div className="mx-auto max-w-3xl px-6 py-14">
      <header className="mb-10 space-y-4 border border-gold/30 bg-charcoal p-6 sm:p-8">
        <p className="text-sm tracking-[0.3em] text-gold">{t("eyebrow")}</p>
        <h1 className="text-3xl sm:text-4xl">
          {t("title", { name: order.customerName })}
        </h1>
        <p className="text-cream/85">
          {t("subtitle", { orderNumber: order.orderNumber })}
        </p>
        <p className="text-sm text-gold-light">{t("verificationNotice")}</p>

        <div className="flex flex-wrap gap-3 pt-2">
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonStyles("primary", "lg")}
            >
              {t("whatsappCta")}
            </a>
          )}
          <Link href="/track" className={buttonStyles("outline", "lg")}>
            {t("trackCta")}
          </Link>
          <Link href="/shop" className={buttonStyles("ghost", "lg")}>
            {t("continueShopping")}
          </Link>
        </div>
      </header>

      <div className="space-y-8">
        {order.status === "pending_payment" && token && (
          <ReceiptReuploadCard
            orderNumber={order.orderNumber}
            rejectionReason={order.rejectionReason}
            auth={{ token }}
            onOrderUpdated={setOrder}
          />
        )}

        <PublicOrderView order={order} />
      </div>
    </div>
  );
}
