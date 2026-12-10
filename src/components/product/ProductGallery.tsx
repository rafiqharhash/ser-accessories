"use client";

import Image from "next/image";
import { useRef, useState, type MouseEvent, type TouchEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/lib/cn";
import { isApiMediaUrl } from "@/lib/image";

export interface ProductGalleryProps {
  images: string[];
  name: string;
  soldOut?: boolean;
}

const SWIPE_THRESHOLD_PX = 40;

export function ProductGallery({ images, name, soldOut }: ProductGalleryProps) {
  const t = useTranslations("Product.gallery");
  const locale = useLocale();
  const isRtl = locale === "ar";

  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");

  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClick = useRef(false);

  function track(event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    setOrigin(`${x}% ${y}%`);
  }

  function select(next: number) {
    const bounded = (next + images.length) % images.length;
    setIndex(bounded);
    setZoomed(false);
  }

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    if (zoomed || images.length <= 1 || event.touches.length !== 1) {
      touchStart.current = null;
      return;
    }
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    if (!touchStart.current || zoomed || images.length <= 1) return;
    const touch = event.changedTouches[0];
    if (!touch) return;

    const dx = touch.clientX - touchStart.current.x;
    const dy = touch.clientY - touchStart.current.y;
    touchStart.current = null;

    // Require clear horizontal swipe intent so vertical page scrolling stays smooth.
    if (Math.abs(dx) < SWIPE_THRESHOLD_PX || Math.abs(dy) > Math.abs(dx)) {
      return;
    }

    suppressNextClick.current = true;
    const forward = isRtl ? dx > 0 : dx < 0;
    select(forward ? index + 1 : index - 1);
  }

  return (
    <div role="group" aria-label={t("label")} className="space-y-4">
      <div
        className="relative touch-pan-y"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <button
          type="button"
          aria-pressed={zoomed}
          aria-label={zoomed ? t("zoomOut") : t("zoomIn")}
          onClick={(event) => {
            if (suppressNextClick.current) {
              suppressNextClick.current = false;
              return;
            }
            track(event);
            setZoomed((value) => !value);
          }}
          onMouseMove={zoomed ? track : undefined}
          className={cn(
            "relative block aspect-square w-full overflow-hidden border border-gold/30 bg-ink",
            zoomed ? "cursor-zoom-out" : "cursor-zoom-in",
          )}
        >
          <Image
            key={images[index]}
            src={images[index]}
            alt={`${name} (${index + 1}/${images.length})`}
            fill
            priority={index === 0}
            loading={index === 0 ? "eager" : "lazy"}
            fetchPriority={index === 0 ? "high" : undefined}
            unoptimized={isApiMediaUrl(images[index])}
            sizes="(min-width: 1024px) 50vw, 100vw"
            style={{ transformOrigin: origin }}
            className={cn(
              "animate-fade-in object-cover transition-transform duration-300 ease-out",
              zoomed && "scale-200",
              soldOut && "grayscale",
            )}
          />
        </button>

        {images.length > 1 && !zoomed && (
          <>
            <button
              type="button"
              aria-label={t("prevImage")}
              onClick={() => select(index - 1)}
              className="absolute start-2 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center border border-gold/35 bg-ink/75 text-gold-light backdrop-blur transition-colors hover:border-gold hover:bg-ink"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                className="size-5 rtl:rotate-180"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m12.5 5-5 5 5 5" />
              </svg>
            </button>
            <button
              type="button"
              aria-label={t("nextImage")}
              onClick={() => select(index + 1)}
              className="absolute end-2 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center border border-gold/35 bg-ink/75 text-gold-light backdrop-blur transition-colors hover:border-gold hover:bg-ink"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                className="size-5 rtl:rotate-180"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m7.5 5 5 5-5 5" />
              </svg>
            </button>
          </>
        )}
      </div>

      {images.length > 1 && (
        <>
          <div className="flex items-center justify-center gap-1 sm:hidden">
            {images.map((src, i) => (
              <button
                key={src}
                type="button"
                aria-label={t("thumbnail", { number: i + 1 })}
                aria-current={i === index}
                onClick={() => select(i)}
                className="flex size-11 items-center justify-center"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "block h-2 rounded-full transition-all duration-300",
                    i === index ? "w-6 bg-gold" : "w-2 bg-gold/35",
                  )}
                />
              </button>
            ))}
          </div>

          <ul className="grid grid-cols-5 gap-3">
            {images.map((src, i) => (
              <li key={src}>
                <button
                  type="button"
                  onClick={() => select(i)}
                  aria-label={t("thumbnail", { number: i + 1 })}
                  aria-current={i === index}
                  className={cn(
                    "relative block aspect-square w-full overflow-hidden border transition-colors duration-300",
                    i === index ? "border-gold" : "border-gold/20 hover:border-gold/60",
                  )}
                >
                  <Image
                    src={src}
                    alt=""
                    fill
                    loading="lazy"
                    unoptimized={isApiMediaUrl(src)}
                    sizes="120px"
                    className="object-cover"
                  />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
