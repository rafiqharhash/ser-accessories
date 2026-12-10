"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/shared/utils/cn";

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Accessible label for the close button (pass a translated string). */
  closeLabel: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/** Accessible modal built on the native <dialog> element (focus trap + Esc for free). */
export function Modal({
  open,
  onClose,
  title,
  closeLabel,
  children,
  footer,
  className,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(event) => {
        // Clicks on the backdrop target the <dialog> itself.
        if (event.target === ref.current) onClose();
      }}
      className={cn(
        "m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl rounded-xl border border-espresso/12 bg-surface p-0 text-espresso shadow-[0_24px_64px_rgb(43_29_20/0.2)]",
        "backdrop:bg-espresso/30 backdrop:backdrop-blur-sm",
        "open:animate-scale-in",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-4 border-b border-espresso/12 px-6 py-4">
        <h2 className="font-heading text-product font-semibold text-espresso">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="text-umber transition-colors duration-300 hover:text-gold-deep"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className="size-5"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="m4 4 12 12M16 4 4 16" strokeLinecap="round" />
          </svg>
        </button>
      </div>
      <div className="px-6 py-6 text-espresso/85">{children}</div>
      {footer && (
        <div className="flex flex-wrap justify-end gap-3 border-t border-espresso/12 px-6 py-4">
          {footer}
        </div>
      )}
    </dialog>
  );
}
