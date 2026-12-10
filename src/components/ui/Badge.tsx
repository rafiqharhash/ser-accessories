import type { HTMLAttributes } from "react";
import { cn } from "@/shared/utils/cn";

export type BadgeVariant = "gold" | "outline" | "muted" | "success" | "danger";

const variants: Record<BadgeVariant, string> = {
  gold: "bg-espresso text-canvas border-espresso",
  outline: "border-gold text-gold-deep",
  muted: "border-umber/50 text-umber",
  success: "border-emerald-400/50 text-emerald-800",
  danger: "border-red-400/50 text-red-700",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ variant = "outline", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-3 py-0.5 text-xs leading-4 font-semibold",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
