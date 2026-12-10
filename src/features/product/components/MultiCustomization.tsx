"use client";

import { useRef, type KeyboardEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { MonogramPreview } from "@/components/ui";
import { cn } from "@/shared/utils/cn";
import { isDraftValid, type Draft } from "@/client/customization";
import { getPhotoUrl } from "@/client/photo-store";
import type { ProductCustomization } from "@/shared/types/product";
import { CustomizationEditor } from "./CustomizationEditor";

export interface MultiCustomizationProps {
  config: ProductCustomization;
  drafts: Draft[];
  activeIndex: number;
  onSelectIndex: (index: number) => void;
  onChangeDraft: (index: number, draft: Draft) => void;
  idPrefix: string;
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      className={cn("size-3.5", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m3.5 8.5 3 3 6-6.5" />
    </svg>
  );
}

export function MultiCustomization({
  config,
  drafts,
  activeIndex,
  onSelectIndex,
  onChangeDraft,
  idPrefix,
}: MultiCustomizationProps) {
  const t = useTranslations("Product.customize");
  const locale = useLocale();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const safeIndex = Math.min(Math.max(activeIndex, 0), Math.max(drafts.length - 1, 0));
  const currentDraft = drafts[safeIndex];
  if (!currentDraft) return null;

  const isCurrentValid = isDraftValid(currentDraft, config);
  const isRtl = locale === "ar";

  function focusTab(index: number) {
    onSelectIndex(index);
    tabRefs.current[index]?.focus();
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const count = drafts.length;
    if (count === 0) return;

    let next: number | null = null;
    if (event.key === "ArrowRight") {
      next = isRtl ? (safeIndex - 1 + count) % count : (safeIndex + 1) % count;
    } else if (event.key === "ArrowLeft") {
      next = isRtl ? (safeIndex + 1) % count : (safeIndex - 1 + count) % count;
    } else if (event.key === "Home") {
      next = 0;
    } else if (event.key === "End") {
      next = count - 1;
    }

    if (next !== null) {
      event.preventDefault();
      focusTab(next);
    }
  }

  return (
    <section
      aria-labelledby={`${idPrefix}-title`}
      className="space-y-5 rounded-xl border border-espresso/20 bg-surface p-5"
    >
      <div>
        <h2 id={`${idPrefix}-title`} className="text-lg text-gold-deep">
          {t("title")}
        </h2>
        <p className="mt-1 text-sm text-espresso/70">{t("hint")}</p>
      </div>

      {/* Stepper header */}
      <div className="flex items-center justify-between gap-3 border border-espresso/12 bg-canvas/60 px-3 py-2">
        <button
          type="button"
          onClick={() => onSelectIndex(Math.max(0, safeIndex - 1))}
          disabled={safeIndex === 0}
          aria-label={t("prevBracelet")}
          className="flex size-9 items-center justify-center border border-espresso/20 text-gold-deep transition-colors duration-300 hover:border-gold hover:bg-gold/10 disabled:pointer-events-none disabled:opacity-35"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className="size-4 rtl:rotate-180"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m12.5 5-5 5 5 5" />
          </svg>
        </button>

        <div className="flex items-center gap-2 text-small text-espresso">
          <span className="font-medium">
            {t("braceletOf", { current: safeIndex + 1, total: drafts.length })}
          </span>
          {isCurrentValid && (
            <span
              aria-label={t("statusComplete")}
              className="inline-flex size-5 items-center justify-center rounded-full border border-emerald-400/50 bg-emerald-400/15 text-emerald-800"
            >
              <CheckIcon />
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSelectIndex(Math.min(drafts.length - 1, safeIndex + 1))}
          disabled={safeIndex === drafts.length - 1}
          aria-label={t("nextBracelet")}
          className="flex size-9 items-center justify-center border border-espresso/20 text-gold-deep transition-colors duration-300 hover:border-gold hover:bg-gold/10 disabled:pointer-events-none disabled:opacity-35"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 20 20"
            className="size-4 rtl:rotate-180"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m7.5 5 5 5-5 5" />
          </svg>
        </button>
      </div>

      {/* Thumbnail tab row */}
      <div
        role="tablist"
        aria-label={t("braceletTabs")}
        onKeyDown={handleTabKeyDown}
        className="flex gap-2 overflow-x-auto pb-1"
      >
        {drafts.map((draft, i) => {
          const complete = isDraftValid(draft, config);
          const selected = i === safeIndex;
          const photoUrl =
            draft.type === "photo" ? getPhotoUrl(draft.photoId) : undefined;
          return (
            <button
              key={i}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${i}`}
              aria-selected={selected}
              aria-controls={`${idPrefix}-panel`}
              tabIndex={selected ? 0 : -1}
              aria-label={t("braceletTabLabel", {
                number: i + 1,
                status: complete ? t("statusComplete") : t("statusIncomplete"),
              })}
              onClick={() => onSelectIndex(i)}
              className={cn(
                "relative flex shrink-0 flex-col items-center gap-1.5 border px-2.5 py-2 transition-colors duration-300",
                selected
                  ? "border-gold bg-gold/15 text-gold-deep"
                  : "border-espresso/12 bg-canvas/40 text-espresso/75 hover:border-gold",
              )}
            >
              <MonogramPreview
                bare
                text={draft.type === "text" ? draft.text : undefined}
                photo={photoUrl}
                alt=""
                className="size-9"
              />
              <span className="text-small font-medium">
                {t("designNumber", { number: i + 1 })}
              </span>
              {complete && (
                <span
                  aria-hidden="true"
                  className="absolute end-1 top-1 flex size-4 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-800"
                >
                  <CheckIcon className="size-2.5" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Active piece editor */}
      <div
        role="tabpanel"
        id={`${idPrefix}-panel`}
        aria-labelledby={`${idPrefix}-tab-${safeIndex}`}
      >
        <CustomizationEditor
          key={safeIndex}
          config={config}
          draft={currentDraft}
          onChange={(next) => onChangeDraft(safeIndex, next)}
          idPrefix={`${idPrefix}-b${safeIndex}`}
          embedded
        />
      </div>
    </section>
  );
}
