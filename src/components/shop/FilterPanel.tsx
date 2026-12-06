"use client";

import { useTranslations } from "next-intl";
import { Button, Input } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { CatalogFilters } from "@/lib/catalog";

export interface FilterPanelProps {
  filters: CatalogFilters;
  onChange: (patch: Partial<CatalogFilters>) => void;
  onReset: () => void;
  /** Keeps ids unique when rendered twice (sidebar + drawer). */
  idPrefix: string;
  /** Hide the category chips on pre-filtered category routes? No: keep for flexibility. */
  className?: string;
}

const categories = ["all", "ring", "bracelet"] as const;

export function FilterPanel({
  filters,
  onChange,
  onReset,
  idPrefix,
  className,
}: FilterPanelProps) {
  const t = useTranslations("Shop");
  const tc = useTranslations("Categories");

  return (
    <div className={cn("space-y-8", className)}>
      <fieldset>
        <legend className="mb-3 text-sm tracking-wide text-gold-light">
          {t("category")}
        </legend>
        <div className="flex flex-wrap gap-2">
          {categories.map((category) => {
            const active = filters.category === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ category })}
                className={cn(
                  "border px-4 py-2 text-sm transition-colors duration-300",
                  active
                    ? "border-gold bg-gold/15 text-gold-light"
                    : "border-gold/25 text-cream/80 hover:border-gold/60 hover:text-gold",
                )}
              >
                {tc(category)}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-3 text-sm tracking-wide text-gold-light">
          {t("price")}
        </legend>
        <div className="grid grid-cols-2 gap-3">
          <Input
            id={`${idPrefix}-min`}
            type="number"
            inputMode="numeric"
            min={0}
            dir="ltr"
            label={t("priceMin")}
            value={filters.minPrice}
            onChange={(event) => onChange({ minPrice: event.target.value })}
          />
          <Input
            id={`${idPrefix}-max`}
            type="number"
            inputMode="numeric"
            min={0}
            dir="ltr"
            label={t("priceMax")}
            value={filters.maxPrice}
            onChange={(event) => onChange({ maxPrice: event.target.value })}
          />
        </div>
      </fieldset>

      <label
        htmlFor={`${idPrefix}-stock`}
        className="flex cursor-pointer items-center gap-3 text-cream/90"
      >
        <input
          id={`${idPrefix}-stock`}
          type="checkbox"
          checked={filters.inStockOnly}
          onChange={(event) => onChange({ inStockOnly: event.target.checked })}
          className="size-5 shrink-0 cursor-pointer appearance-none border border-gold/50 bg-charcoal transition-colors checked:border-gold checked:bg-gold checked:bg-[url('data:image/svg+xml;utf8,<svg%20xmlns=%22http://www.w3.org/2000/svg%22%20viewBox=%220%200%2020%2020%22><path%20d=%22m5%2010%203.5%203.5L15%207%22%20fill=%22none%22%20stroke=%22%230A0A0A%22%20stroke-width=%222%22/></svg>')] checked:bg-center"
        />
        {t("inStockOnly")}
      </label>

      <Button variant="ghost" size="sm" onClick={onReset} className="-ms-3">
        {t("reset")}
      </Button>
    </div>
  );
}
