import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type BadgeVariant = "gold" | "outline" | "muted" | "success" | "danger";

const variants: Record<BadgeVariant, string> = {
  gold: "bg-linear-to-br from-gold-light to-gold-dark text-ink border-gold",
  outline: "border-gold text-gold",
  muted: "border-muted/50 text-muted",
  success: "border-emerald-400/50 text-emerald-300",
  danger: "border-red-400/50 text-red-300",
};

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({ variant = "outline", className, ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center border px-3 py-0.5 font-heading text-small font-semibold ltr:tracking-[0.06em] ltr:uppercase rtl:font-bold",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}
