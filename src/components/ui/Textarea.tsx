import { forwardRef, useId, type TextareaHTMLAttributes } from "react";
import { cn } from "@/shared/utils/cn";
import { fieldControl, fieldError, fieldLabel } from "./field";

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { label, error, id, className, rows = 4, ...props },
  ref,
) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const errorId = `${fieldId}-error`;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={fieldId} className={fieldLabel}>
          {label}
        </label>
      )}
      <textarea
        ref={ref}
        id={fieldId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? errorId : undefined}
        className={cn(fieldControl, "resize-y", className)}
        {...props}
      />
      {error && (
        <span id={errorId} role="alert" className={fieldError}>
          {error}
        </span>
      )}
    </div>
  );
});
