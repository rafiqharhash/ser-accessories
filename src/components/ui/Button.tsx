import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "@/shared/utils/cn";

export type ButtonVariant = "primary" | "outline" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-lg font-body font-semibold whitespace-nowrap " +
  "transition-[transform,box-shadow,background-color,color,border-color] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] select-none " +
  "hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] " +
  "disabled:pointer-events-none disabled:opacity-40";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-espresso text-canvas border border-espresso " +
    "hover:shadow-[0_8px_24px_rgb(43_29_20/0.18)]",
  outline:
    "border border-espresso/30 text-espresso bg-transparent " +
    "hover:border-espresso hover:bg-espresso/5",
  ghost:
    "border border-transparent text-espresso bg-transparent " +
    "hover:text-gold-deep hover:bg-espresso/5",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-10 px-3 text-small",
  md: "h-11 px-6 text-base",
  lg: "h-12 px-6 text-base",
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
