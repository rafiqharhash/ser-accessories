"use client";

import { useId, useState, type InputHTMLAttributes } from "react";
import { useTranslations } from "next-intl";
import { fieldControl, fieldError, fieldHint, fieldLabel } from "@/components/ui/field";
import { cn } from "@/shared/utils/cn";

/** Password field with a show / hide toggle. */
export function PasswordInput({
  label,
  hint,
  error,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: string;
  hint?: string;
  error?: string;
}) {
  const t = useTranslations("Account");
  const id = useId();
  const [visible, setVisible] = useState(false);
  const describedBy = [hint && !error ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="w-full">
      <label htmlFor={id} className={fieldLabel}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          dir="ltr"
          className={cn(fieldControl, "pe-20 text-start", className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-pressed={visible}
          className="absolute inset-y-0 end-0 flex min-w-16 items-center justify-center rounded-e-lg px-3 text-small font-medium text-umber hover:text-espresso"
        >
          {visible ? t("hidePassword") : t("showPassword")}
        </button>
      </div>
      {hint && !error && (
        <span id={`${id}-hint`} className={fieldHint}>
          {hint}
        </span>
      )}
      {error && (
        <span id={`${id}-error`} role="alert" className={fieldError}>
          {error}
        </span>
      )}
    </div>
  );
}
