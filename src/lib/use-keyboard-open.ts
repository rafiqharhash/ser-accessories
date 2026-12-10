"use client";

import { useEffect, useState } from "react";

/**
 * Detects whether an on-screen virtual keyboard is likely open on mobile viewports,
 * so sticky bottom action bars and floating buttons can yield screen space.
 */
export function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const baselineHeight = window.innerHeight;

    function checkViewport() {
      const vv = window.visualViewport;
      if (!vv) return;
      const isNarrow = window.innerWidth < 1024;
      const shrunk = vv.height < Math.max(baselineHeight, window.innerHeight) - 140;
      setOpen(isNarrow && shrunk);
    }

    function handleFocusIn(event: FocusEvent) {
      const target = event.target as HTMLElement | null;
      if (!target || window.innerWidth >= 1024) return;
      const tag = target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        const type = (target as HTMLInputElement).type;
        if (type !== "checkbox" && type !== "radio" && type !== "file") {
          setOpen(true);
        }
      }
    }

    function handleFocusOut() {
      // Delay briefly to allow focus transfer between adjacent inputs.
      window.setTimeout(() => {
        const active = document.activeElement as HTMLElement | null;
        const tag = active?.tagName;
        if (tag !== "INPUT" && tag !== "TEXTAREA" && tag !== "SELECT") {
          setOpen(false);
        }
      }, 80);
    }

    const vv = window.visualViewport;
    vv?.addEventListener("resize", checkViewport);
    document.addEventListener("focusin", handleFocusIn);
    document.addEventListener("focusout", handleFocusOut);

    return () => {
      vv?.removeEventListener("resize", checkViewport);
      document.removeEventListener("focusin", handleFocusIn);
      document.removeEventListener("focusout", handleFocusOut);
    };
  }, []);

  return open;
}
