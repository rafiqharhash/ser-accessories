import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui";
import { cn } from "@/lib/cn";
import { discountPercent, formatPrice } from "@/lib/format";

export interface PriceProps {
  price: number;
  compareAtPrice?: number;
  size?: "md" | "lg";
  /** Show the "-20%" badge next to the price. */
  showBadge?: boolean;
}

export function Price({ price, compareAtPrice, size = "md", showBadge }: PriceProps) {
  const locale = useLocale();
  const t = useTranslations("Card");
  const percent = discountPercent(price, compareAtPrice);

  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span
        aria-label={t("nowPrice", { price: formatPrice(price, locale) })}
        className={cn(
          "font-heading text-gold-light",
          size === "lg" ? "text-3xl" : "text-lg",
        )}
      >
        {formatPrice(price, locale)}
      </span>
      {percent > 0 && compareAtPrice && (
        <>
          <s
            aria-label={t("wasPrice", { price: formatPrice(compareAtPrice, locale) })}
            className={cn("text-muted", size === "lg" ? "text-lg" : "text-sm")}
          >
            {formatPrice(compareAtPrice, locale)}
          </s>
          {showBadge && <Badge variant="gold">{t("discount", { percent })}</Badge>}
        </>
      )}
    </div>
  );
}
