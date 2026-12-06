"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button, Input, LensPreview } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ImageProcessingError, processPhoto } from "@/lib/image";
import type { CartCustomization } from "@/types/cart";
import type { ProductCustomization } from "@/types/product";

export interface CustomizationEditorProps {
  config: ProductCustomization;
  value: CartCustomization;
  onChange: (value: CartCustomization) => void;
}

export function CustomizationEditor({
  config,
  value,
  onChange,
}: CustomizationEditorProps) {
  const t = useTranslations("Product.customize");
  const fileInput = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"text" | "photo">(config.allowText ? "text" : "photo");
  const [error, setError] = useState<string>();

  const showTabs = config.allowText && config.allowPhoto;

  function switchMode(next: "text" | "photo") {
    setMode(next);
    setError(undefined);
    // Only one customization type is kept at a time.
    onChange({});
  }

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(undefined);
    try {
      onChange({ photo: await processPhoto(file) });
    } catch (caught) {
      const code = caught instanceof ImageProcessingError ? caught.code : "readError";
      setError(t(code));
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <section
      aria-labelledby="customize-title"
      className="space-y-5 border border-gold/30 bg-charcoal p-5"
    >
      <div>
        <h2 id="customize-title" className="text-lg text-gold">
          {t("title")}
        </h2>
        <p className="mt-1 text-sm text-cream/70">{t("hint")}</p>
      </div>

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
              aria-pressed={mode === item}
              onClick={() => switchMode(item)}
              className={cn(
                "px-4 py-2 text-sm transition-colors duration-300",
                mode === item
                  ? "bg-gold/15 text-gold-light"
                  : "text-cream/70 hover:text-gold",
              )}
            >
              {item === "text" ? t("modeText") : t("modePhoto")}
            </button>
          ))}
        </div>
      )}

      {mode === "text" ? (
        <div>
          <Input
            label={t("textLabel")}
            placeholder={t("textPlaceholder")}
            maxLength={config.maxChars}
            value={value.text ?? ""}
            onChange={(event) =>
              onChange(event.target.value ? { text: event.target.value } : {})
            }
          />
          <p className="mt-2 text-end text-xs text-muted" aria-live="polite">
            {t("counter", { count: (value.text ?? "").length, max: config.maxChars })}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-gold-light">{t("photoLabel")}</p>
          <div className="flex flex-wrap gap-3">
            <input
              ref={fileInput}
              id="customize-photo"
              type="file"
              accept="image/*"
              className="peer sr-only"
              onChange={(event) => onFile(event.target.files?.[0])}
            />
            <label
              htmlFor="customize-photo"
              className="inline-flex h-11 cursor-pointer items-center border border-gold px-6 text-gold transition-colors duration-300 peer-focus-visible:outline peer-focus-visible:outline-1 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-gold-light hover:bg-gold/10"
            >
              {value.photo ? t("replacePhoto") : t("choosePhoto")}
            </label>
            {value.photo && (
              <Button variant="ghost" onClick={() => onChange({})}>
                {t("removePhoto")}
              </Button>
            )}
          </div>
          <p className="text-xs text-muted">{t("privacy")}</p>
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
          text={value.text}
          photo={value.photo}
          alt={t("previewAlt")}
          emptyLabel={t("previewEmpty")}
          className="mx-auto max-w-sm"
        />
      </div>
    </section>
  );
}
