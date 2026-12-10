import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "outline" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 font-heading font-semibold rtl:font-bold ltr:tracking-[0.06em] ltr:uppercase whitespace-nowrap " +
  "transition-all duration-300 ease-out select-none " +
  "disabled:pointer-events-none disabled:opacity-40";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-linear-to-br from-gold-light via-gold to-gold-dark text-ink border border-gold " +
    "hover:brightness-110 hover:shadow-[0_0_24px_-6px_var(--color-gold)] active:brightness-95",
  outline:
    "border border-gold text-gold bg-transparent " +
    "hover:bg-gold/10 hover:text-gold-light hover:border-gold-light",
  ghost:
    "border border-transparent text-cream bg-transparent " +
    "hover:text-gold hover:bg-cream/5",
};

const sizes: Record<ButtonSize, string> = {
  sm: "min-h-11 px-4 text-small",
  md: "min-h-11 px-6 text-base",
  lg: "min-h-14 px-8 sm:px-10 text-body",
};

/** Class helper so links (e.g. next-intl <Link>) can look like buttons. */
export function buttonStyles(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return cn(base, variants[variant], sizes[size], className);
}

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", className, type = "button", ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={buttonStyles(variant, size, className)}
      {...props}
    />
  );
});
