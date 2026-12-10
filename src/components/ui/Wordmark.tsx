import { useTranslations } from "next-intl";
import { cn } from "@/shared/utils/cn";

/** Text logo: "Ser" in Cormorant (EN) or "سِر" in Amiri (AR). */
export function Wordmark({ className }: { className?: string }) {
  const t = useTranslations("Brand");
  return (
    <span
      className={cn(
        "font-heading text-2xl leading-8 font-semibold text-espresso",
        className,
      )}
    >
      {t("short")}
    </span>
  );
}
