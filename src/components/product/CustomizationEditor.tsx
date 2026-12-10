"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, buttonStyles, Input, LensPreview } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { Draft } from "@/lib/customization";
import { ImageProcessingError, prepareCustomizerPhoto } from "@/lib/image";
import { addPhoto, getPhotoUrl } from "@/lib/photo-store";
import type { ProductCustomization } from "@/types/product";

export interface CustomizationEditorProps {
  config: ProductCustomization;
  draft: Draft;
  onChange: (draft: Draft) => void;
  idPrefix: string;
  embedded?: boolean;
}

export function CustomizationEditor({
  config,
  draft,
  onChange,
  idPrefix,
  embedded = false,
}: CustomizationEditorProps) {
  const t = useTranslations("Product.customize");
  const fileInput = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string>();

  const showTabs = config.allowText && config.allowPhoto;
  const photoUrl = draft.type === "photo" ? getPhotoUrl(draft.photoId) : undefined;

  function switchMode(next: "text" | "photo") {
    if (next === draft.type) return;
    setError(undefined);
    onChange({ type: next, text: "", photoId: undefined });
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    try {
      const prepared = await prepareCustomizerPhoto(file);
      const photoId = addPhoto(prepared);
      onChange({ type: "photo", text: "", photoId });
    } catch (caught) {
      const code = caught instanceof ImageProcessingError ? caught.code : "readError";
      setError(t(code));
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const content = (
    <div className="space-y-5">
      {!embedded && (
        <div>
          <h2 id={`${idPrefix}-title`} className="text-lg text-gold">
            {t("title")}
          </h2>
          <p className="mt-1 text-sm text-cream/70">{t("hint")}</p>
        </div>
      )}

      {showTabs && (
        <div
          role="group"
          aria-label={t("mode")}
          className="grid grid-cols-2 border border-gold/30"
        >
          {(["text", "photo"] as const).map((item) => (
            <button
              key={item}
              type="button"
              aria-pressed={draft.type === item}
              onClick={() => switchMode(item)}
              className={cn(
                "min-h-11 px-4 py-2 text-sm transition-colors duration-300",
                draft.type === item
                  ? "bg-gold/15 text-gold-light"
                  : "text-cream/70 hover:text-gold",
              )}
            >
              {item === "text" ? t("modeText") : t("modePhoto")}
            </button>
          ))}
        </div>
      )}

      {draft.type === "text" ? (
        <div>
          <Input
            id={`${idPrefix}-text`}
            label={t("textLabel")}
            placeholder={t("textPlaceholder")}
            maxLength={config.maxChars}
            value={draft.text}
            onChange={(event) => onChange({ type: "text", text: event.target.value })}
          />
          <p className="mt-2 text-end text-small text-muted" aria-live="polite">
            {t("counter", { count: draft.text.length, max: config.maxChars })}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-gold-light">{t("photoLabel")}</p>
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInput}
              id={`${idPrefix}-photo`}
              type="file"
              accept="image/*,.heic,.heif"
              className="peer sr-only"
              onChange={(event) => onFile(event.target.files?.[0])}
            />
            <label
              htmlFor={`${idPrefix}-photo`}
              className={buttonStyles(
                "outline",
                "sm",
                "cursor-pointer peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-gold-light",
              )}
            >
              {photoUrl ? t("replacePhoto") : t("choosePhoto")}
            </label>
            {photoUrl && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onChange({ type: "photo", text: "", photoId: undefined })}
              >
                {t("removePhoto")}
              </Button>
            )}
          </div>
          <p className="text-small text-muted">{t("privacy")}</p>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-300">
          {error}
        </p>
      )}

      <div>
        <p className="mb-3 text-sm text-gold-light">{t("preview")}</p>
        <LensPreview
          text={draft.type === "text" ? draft.text : undefined}
          photo={photoUrl}
          alt={t("previewAlt")}
          emptyLabel={t("previewEmpty")}
          className="mx-auto max-w-56 sm:max-w-sm"
        />
      </div>
    </div>
  );

  if (embedded) return content;

  return (
    <section
      aria-labelledby={`${idPrefix}-title`}
      className="border border-gold/30 bg-charcoal p-5"
    >
      {content}
    </section>
  );
}
