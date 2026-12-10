import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { OrderStatus } from "@/models/Order";

const PIPELINE: OrderStatus[] = [
  "payment_review",
  "confirmed",
  "preparing",
  "shipped",
  "delivered",
];

export interface OrderTimelineProps {
  status: OrderStatus;
  statusHistory: Array<{ status: OrderStatus; changedAt: string }>;
}

export function OrderTimeline({ status, statusHistory }: OrderTimelineProps) {
  const t = useTranslations("Order");
  const locale = useLocale();

  const historyMap = new Map<OrderStatus, string>();
  for (const entry of statusHistory) {
    historyMap.set(entry.status, entry.changedAt);
  }

  const formatter = new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-EG", {
    dateStyle: "medium",
    timeStyle: "short",
  });

  if (status === "cancelled") {
    const cancelledAt = historyMap.get("cancelled");
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="danger">{t("statuses.cancelled")}</Badge>
          {cancelledAt && (
            <span className="text-small text-muted">
              {formatter.format(new Date(cancelledAt))}
            </span>
          )}
        </div>
      </div>
    );
  }

  const activeStepIndex = status === "pending_payment" ? 0 : PIPELINE.indexOf(status);

  return (
    <ol className="space-y-4 border-s border-gold/30 ps-5">
      {PIPELINE.map((step, index) => {
        const done = index <= activeStepIndex;
        const current = index === activeStepIndex;
        const timestamp = historyMap.get(step);

        return (
          <li key={step} className="relative">
            <span
              aria-hidden="true"
              className={cn(
                "absolute -start-[26px] top-1.5 size-2.5 rounded-full border",
                done ? "border-gold bg-gold" : "border-gold/40 bg-ink",
                current && "ring-4 ring-gold/20",
              )}
            />
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span
                className={cn(
                  "font-heading text-small font-semibold rtl:font-bold",
                  done ? "text-gold-light" : "text-muted",
                )}
              >
                {t(`statuses.${step}`)}
              </span>
              {timestamp && (
                <span className="text-small text-muted">
                  {formatter.format(new Date(timestamp))}
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
