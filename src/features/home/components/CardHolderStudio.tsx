"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { useTranslations } from "next-intl";
import { buttonStyles } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { LEATHER_HEX } from "@/shared/catalog";
import { COLOR_KEYS, type ColorKey } from "@/shared/types/product";
import { cn } from "@/shared/utils/cn";
import type { CardHolderScene } from "../studio/card-holder-scene";

const DEFAULT_COLOR: ColorKey = "cognac";
const DEFAULT_INITIALS = "SA";

/**
 * "Try it in 3D": a turnable card holder where visitors pick the leather and type initials.
 * Three.js is loaded only when the section approaches the viewport.
 */
export function CardHolderStudio({ productSlug }: { productSlug?: string }) {
  const t = useTranslations("Home.studio");
  const tColors = useTranslations("Colors");
  const [color, setColor] = useState<ColorKey>(DEFAULT_COLOR);
  const [initials, setInitials] = useState(DEFAULT_INITIALS);
  const [failed, setFailed] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<CardHolderScene | null>(null);
  // Latest values for the lazy init without re-running the effect.
  const latest = useRef({ color, initials });
  useEffect(() => {
    latest.current = { color, initials };
  }, [color, initials]);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    if (!box || !canvas) return;
    let cancelled = false;

    const start = async () => {
      try {
        const { createCardHolderScene } = await import("../studio/card-holder-scene");
        if (cancelled) return;
        sceneRef.current = createCardHolderScene({
          canvas,
          container: box,
          color: LEATHER_HEX[latest.current.color],
          initials: latest.current.initials,
          reducedMotion: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
          fontFamily:
            getComputedStyle(document.documentElement)
              .getPropertyValue("--nf-cormorant")
              .trim() || "serif",
        });
      } catch {
        if (!cancelled) setFailed(true);
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect();
          void start();
        }
      },
      { rootMargin: "400px" },
    );
    observer.observe(box);

    return () => {
      cancelled = true;
      observer.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    };
  }, []);

  useEffect(() => sceneRef.current?.setColor(LEATHER_HEX[color]), [color]);
  useEffect(() => sceneRef.current?.setInitials(initials), [initials]);

  const onInitials = (event: ChangeEvent<HTMLInputElement>) =>
    setInitials(
      event.target.value
        .toUpperCase()
        .replace(/[^A-Z]/g, "")
        .slice(0, 3),
    );

  const leatherName = tColors(color);
  const productHref = productSlug
    ? { pathname: `/product/${productSlug}`, query: { color, initials } }
    : "/shop";

  return (
    <section
      id="personalise"
      aria-labelledby="studio-title"
      className="mx-auto grid max-w-6xl scroll-mt-28 items-center gap-12 px-6 pb-24 md:px-8 lg:grid-cols-[1fr_1.1fr]"
    >
      <div className="flex flex-col gap-6">
        <p className="type-eyebrow">{t("eyebrow")}</p>
        <h2 id="studio-title" className="reveal text-section">
          {t("title")}
        </h2>
        <p className="text-umber">{t("text")}</p>

        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-small font-medium">
            {t("leather")}: <span className="font-normal text-umber">{leatherName}</span>
          </legend>
          <div className="flex flex-wrap gap-3">
            {COLOR_KEYS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setColor(key)}
                aria-pressed={key === color}
                aria-label={t("swatchLabel", { leather: tColors(key) })}
                style={{ backgroundColor: LEATHER_HEX[key] }}
                className={cn(
                  "size-11 rounded-full transition-shadow duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
                  key === color
                    ? "shadow-[0_0_0_3px_var(--color-canvas),0_0_0_5px_var(--color-espresso)]"
                    : "shadow-[0_0_0_1px_rgb(43_29_20/0.2)] hover:shadow-[0_0_0_3px_var(--color-canvas),0_0_0_5px_rgb(43_29_20/0.3)]",
                )}
              />
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-2">
          <label htmlFor="studio-initials" className="text-small font-medium">
            {t("initialsLabel")}
          </label>
          <input
            id="studio-initials"
            value={initials}
            onChange={onInitials}
            maxLength={3}
            autoComplete="off"
            dir="ltr"
            className="h-11 w-40 rounded-lg border border-espresso/30 bg-surface px-3 font-[family-name:var(--font-cormorant)] text-2xl font-semibold tracking-[0.2em] text-espresso hover:border-espresso/60 focus:border-espresso"
          />
        </div>

        <p className="text-xs text-umber">{t("hint")}</p>
        <div>
          <Link href={productHref} className={buttonStyles("primary", "lg")}>
            {t("cta")}
          </Link>
        </div>
      </div>

      <div
        ref={boxRef}
        className="relative aspect-square max-h-[560px] w-full overflow-hidden rounded-2xl bg-sunken"
      >
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={t("canvasLabel", {
            leather: leatherName,
            initials: initials || "—",
          })}
          className="absolute inset-0 size-full cursor-grab touch-pan-y"
        />
        {failed && (
          <p className="absolute inset-0 flex items-center justify-center p-6 text-center text-small text-umber">
            {t("noWebgl")}
          </p>
        )}
      </div>
    </section>
  );
}
