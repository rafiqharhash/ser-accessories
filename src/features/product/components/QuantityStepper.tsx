"use client";

import { useLocale } from "next-intl";
import { cn } from "@/shared/utils/cn";

export interface QuantityStepperProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max: number;
  label: string;
  increaseLabel: string;
  decreaseLabel: string;
  size?: "sm" | "md";
}

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max,
  label,
  increaseLabel,
  decreaseLabel,
  size = "md",
}: QuantityStepperProps) {
  const locale = useLocale();
  const button = cn(
    "flex items-center justify-center text-gold-deep transition-colors duration-300 hover:bg-gold/10 disabled:opacity-30 disabled:hover:bg-transparent",
    size === "sm" ? "size-8" : "size-11",
  );

  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex items-center border border-espresso/20"
    >
      <button
        type="button"
        className={button}
        aria-label={decreaseLabel}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
      >
        −
      </button>
      <output
        aria-live="polite"
        className={cn(
          "text-center text-espresso",
          size === "sm" ? "w-8 text-sm" : "w-12",
        )}
      >
        {new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en").format(value)}
      </output>
      <button
        type="button"
        className={button}
        aria-label={increaseLabel}
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
      >
        +
      </button>
    </div>
  );
}
