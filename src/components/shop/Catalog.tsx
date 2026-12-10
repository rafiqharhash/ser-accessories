"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { ProductCard } from "@/components/product/ProductCard";
import { Button, Drawer, Input, Select } from "@/components/ui";
import {
  applyFilters,
  defaultFilters,
  type CatalogFilters,
  type SortKey,
} from "@/lib/catalog";
import type { Product } from "@/types/product";
import { FilterPanel } from "./FilterPanel";

export interface CatalogProps {
  products: Product[];
  initialCategory: CatalogFilters["category"];
}

export function Catalog({ products, initialCategory }: CatalogProps) {
  const t = useTranslations("Shop");
  const [filters, setFilters] = useState<CatalogFilters>(() =>
    defaultFilters(initialCategory),
  );
  const [drawerOpen, setDrawerOpen] = useState(false);

  const results = useMemo(() => applyFilters(products, filters), [products, filters]);
  const patch = (next: Partial<CatalogFilters>) =>
    setFilters((current) => ({ ...current, ...next }));
  const reset = () => setFilters(defaultFilters(initialCategory));

  const sortOptions: { value: SortKey; label: string }[] = [
    { value: "newest", label: t("sortNewest") },
    { value: "priceAsc", label: t("sortPriceAsc") },
    { value: "priceDesc", label: t("sortPriceDesc") },
  ];

  return (
    <div className="grid gap-10 lg:grid-cols-[16rem_1fr]">
      <aside className="hidden lg:block" aria-label={t("filters")}>
        <h2 className="mb-6 text-lg text-gold">{t("filters")}</h2>
        <FilterPanel filters={filters} onChange={patch} onReset={reset} idPrefix="side" />
      </aside>

      <div>
        <div className="mb-8 grid gap-4 sm:grid-cols-[1fr_14rem] lg:items-end">
          <Input
            type="search"
            label={t("search")}
            placeholder={t("searchPlaceholder")}
            value={filters.query}
            onChange={(event) => patch({ query: event.target.value })}
          />
          <Select
            label={t("sort")}
            value={filters.sort}
            options={sortOptions}
            onChange={(event) => patch({ sort: event.target.value as SortKey })}
          />
        </div>

        <div className="mb-6 flex items-center justify-between gap-4">
          <p role="status" aria-live="polite" className="text-sm text-muted">
            {t("results", { count: results.length })}
          </p>
          <Button
            variant="outline"
            size="sm"
            className="lg:hidden"
            onClick={() => setDrawerOpen(true)}
            aria-haspopup="dialog"
          >
            {t("filters")}
          </Button>
        </div>

        {results.length === 0 ? (
          <div className="flex flex-col items-center gap-4 border border-dashed border-gold/30 px-6 py-20 text-center">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-12 text-gold/60"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
            >
              <circle cx="11" cy="11" r="6" />
              <path d="m20 20-4.2-4.2" strokeLinecap="round" />
            </svg>
            <h3 className="text-xl text-gold-light">{t("empty.title")}</h3>
            <p className="text-cream/70">{t("empty.text")}</p>
            <Button variant="outline" onClick={reset}>
              {t("reset")}
            </Button>
          </div>
        ) : (
          <ul
            aria-label={t("resultsLabel")}
            className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3"
          >
            {results.map((product, index) => (
              <li key={product.id}>
                <ProductCard product={product} priority={index < 3} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <Drawer
        side="start"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={t("filters")}
        closeLabel={t("closeFilters")}
        footer={
          <Button className="w-full" onClick={() => setDrawerOpen(false)}>
            {t("showResults")} ({results.length})
          </Button>
        }
      >
        <FilterPanel
          filters={filters}
          onChange={patch}
          onReset={reset}
          idPrefix="drawer"
        />
      </Drawer>
    </div>
  );
}
