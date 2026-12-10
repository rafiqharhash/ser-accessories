"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { cn } from "@/shared/utils/cn";

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel: string;
  /** Which inline edge the drawer attaches to (flips automatically in RTL). */
  side?: "start" | "end";
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}

/** Slide-over panel built on the native <dialog> element. */
export function Drawer({
  open,
  onClose,
  title,
  closeLabel,
  side = "end",
  children,
  footer,
  className,
}: DrawerProps) {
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
        if (event.target === ref.current) onClose();
      }}
      className={cn(
        "my-0 h-dvh max-h-dvh w-full max-w-md border-espresso/20 bg-surface p-0 text-espresso",
        "backdrop:bg-espresso/30 backdrop:backdrop-blur-sm",
        side === "end"
          ? "ms-auto me-0 border-s open:animate-slide-in-end rtl:open:animate-slide-in-start"
          : "ms-0 me-auto border-e open:animate-slide-in-start rtl:open:animate-slide-in-end",
        className,
      )}
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-4 border-b border-espresso/12 px-6 py-5">
          <h2 className="font-heading text-product font-semibold text-espresso">
            {title}
          </h2>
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
        <div className="flex-1 overflow-y-auto px-6 py-6">{children}</div>
        {footer && <div className="border-t border-espresso/12 px-6 py-5">{footer}</div>}
      </div>
    </dialog>
  );
}
