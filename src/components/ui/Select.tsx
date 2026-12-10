import { forwardRef, useId, type SelectHTMLAttributes } from "react";
import { cn } from "@/shared/utils/cn";
import { fieldControl, fieldError, fieldLabel } from "./field";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "children"
> {
  label?: string;
  error?: string;
  options: SelectOption[];
  placeholder?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, id, className, options, placeholder, defaultValue, ...props },
  ref,
) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = `${selectId}-error`;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={selectId} className={fieldLabel}>
          {label}
        </label>
      )}
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          defaultValue={
            props.value === undefined
              ? (defaultValue ?? (placeholder ? "" : undefined))
              : undefined
          }
          className={cn(
            fieldControl,
            "appearance-none pe-10 [&>option]:bg-surface",
            className,
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {/* Chevron: `end-*` flips automatically in RTL */}
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          className="pointer-events-none absolute end-4 top-1/2 size-4 -translate-y-1/2 text-gold-deep"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="m5 8 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      {error && (
        <span id={errorId} role="alert" className={fieldError}>
          {error}
        </span>
      )}
    </div>
  );
});
