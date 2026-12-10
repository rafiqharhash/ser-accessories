import { useTranslations } from "next-intl";
import { Badge, type BadgeVariant } from "@/components/ui";
import type { OrderStatus } from "@/server/db/models/Order";

const VARIANT_MAP: Record<OrderStatus, BadgeVariant> = {
  pending_payment: "muted",
  payment_review: "gold",
  confirmed: "outline",
  preparing: "outline",
  shipped: "outline",
  delivered: "success",
  cancelled: "danger",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations("Order.statuses");
  return <Badge variant={VARIANT_MAP[status]}>{t(status)}</Badge>;
}
