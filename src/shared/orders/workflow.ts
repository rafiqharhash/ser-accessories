import type { AdminRole } from "@/server/db/models/AdminUser";
import type { OrderStatus } from "@/server/db/models/Order";

export const ALLOWED_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  pending_payment: ["payment_review", "cancelled"],
  payment_review: ["confirmed", "pending_payment", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export function requiresOwnerToCancel(fromStatus: OrderStatus): boolean {
  return (
    fromStatus === "confirmed" ||
    fromStatus === "preparing" ||
    fromStatus === "shipped" ||
    fromStatus === "delivered"
  );
}

export function canTransition(
  fromStatus: OrderStatus,
  toStatus: OrderStatus,
  role: AdminRole,
): boolean {
  const allowed = ALLOWED_TRANSITIONS[fromStatus] ?? [];
  if (!allowed.includes(toStatus)) return false;
  if (toStatus === "cancelled" && requiresOwnerToCancel(fromStatus)) {
    return role === "owner";
  }
  return true;
}

export function getAllowedTransitionsForRole(
  fromStatus: OrderStatus,
  role: AdminRole,
): OrderStatus[] {
  return (ALLOWED_TRANSITIONS[fromStatus] ?? []).filter((toStatus) =>
    canTransition(fromStatus, toStatus, role),
  );
}

export function requiresTransitionReason(
  fromStatus: OrderStatus,
  toStatus: OrderStatus,
): boolean {
  return (
    toStatus === "cancelled" ||
    (fromStatus === "payment_review" && toStatus === "pending_payment")
  );
}
