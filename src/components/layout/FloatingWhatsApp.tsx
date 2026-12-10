"use client";

import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { useKeyboardOpen } from "@/lib/use-keyboard-open";

export function FloatingWhatsApp({ whatsappNumber }: { whatsappNumber: string }) {
  const t = useTranslations("FloatingWhatsApp");
  const pathname = usePathname();
  const keyboardOpen = useKeyboardOpen();

  const digits = whatsappNumber.replace(/\D/g, "");
  if (!digits || keyboardOpen) return null;

  const isProductPage = pathname.startsWith("/product/");
  const href = `https://wa.me/${digits}?text=${encodeURIComponent(t("prefill"))}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("label")}
      title={t("label")}
      className={cn(
        "fixed end-4 z-30 flex size-13 items-center justify-center rounded-full border border-gold bg-charcoal/95 text-gold shadow-[0_8px_28px_-6px_rgba(201,162,75,0.45)] backdrop-blur transition-all duration-300 hover:scale-105 hover:bg-gold hover:text-ink sm:end-6 lg:bottom-6 print:hidden",
        isProductPage
          ? "bottom-[calc(5.75rem+env(safe-area-inset-bottom))]"
          : "bottom-[calc(1.25rem+env(safe-area-inset-bottom))]",
      )}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="currentColor">
        <path d="M12.04 2C6.51 2 2.02 6.49 2.02 12.02c0 1.96.56 3.85 1.62 5.47L2 22l4.66-1.57a9.97 9.97 0 0 0 5.38 1.56h.01c5.52 0 10.01-4.49 10.01-10.02C22.06 6.49 17.57 2 12.04 2Zm5.82 14.23c-.24.68-1.42 1.3-1.97 1.38-.51.07-1.15.1-1.85-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.9-4.27-5.05-4.47-.14-.2-1.2-1.6-1.2-3.05 0-1.45.76-2.16 1.03-2.46.27-.3.59-.37.78-.37.2 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.83 2.02.9 2.17.07.15.12.33.02.53-.1.2-.15.32-.3.5-.15.17-.31.38-.44.51-.15.15-.3.31-.13.6.17.3.76 1.25 1.63 2.03 1.12 1 2.07 1.31 2.36 1.46.3.15.47.12.64-.08.17-.2.74-.86.94-1.15.2-.3.4-.25.67-.15.27.1 1.72.81 2.01.96.3.15.49.22.56.34.07.12.07.7-.17 1.38Z" />
      </svg>
    </a>
  );
}
