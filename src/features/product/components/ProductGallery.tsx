"use client";

import Image from "next/image";
import { useState, type MouseEvent } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/shared/utils/cn";
import { isApiMediaUrl } from "@/shared/utils/image";

export interface ProductGalleryProps {
  images: string[];
  name: string;
  soldOut?: boolean;
}

export function ProductGallery({ images, name, soldOut }: ProductGalleryProps) {
  const t = useTranslations("Product.gallery");
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState("50% 50%");

  function track(event: MouseEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    setOrigin(`${x}% ${y}%`);
  }

  function select(next: number) {
    setIndex(next);
    setZoomed(false);
  }

  return (
    <div role="group" aria-label={t("label")} className="space-y-4">
      <button
        type="button"
        aria-pressed={zoomed}
        aria-label={zoomed ? t("zoomOut") : t("zoomIn")}
        onClick={(event) => {
          track(event);
          setZoomed((value) => !value);
        }}
        onMouseMove={zoomed ? track : undefined}
        className={cn(
          "relative block aspect-[4/5] w-full overflow-hidden rounded-2xl bg-sunken",
          zoomed ? "cursor-zoom-out" : "cursor-zoom-in",
        )}
      >
        <Image
          key={images[index]}
          src={images[index]}
          alt={`${name} (${index + 1}/${images.length})`}
          fill
          priority={index === 0}
          unoptimized={isApiMediaUrl(images[index])}
          sizes="(min-width: 1024px) 50vw, 100vw"
          style={{ transformOrigin: origin }}
          className={cn(
            "animate-fade-in object-cover transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            zoomed && "scale-200",
            soldOut && "grayscale",
          )}
        />
      </button>

      {images.length > 1 && (
        <ul className="grid grid-cols-5 gap-3">
          {images.map((src, i) => (
            <li key={src}>
              <button
                type="button"
                onClick={() => select(i)}
                aria-label={t("thumbnail", { number: i + 1 })}
                aria-current={i === index}
                className={cn(
                  "relative block aspect-square w-full overflow-hidden rounded-lg border-2 bg-sunken transition-colors duration-300",
                  i === index
                    ? "border-espresso"
                    : "border-transparent hover:border-espresso/30",
                )}
              >
                <Image
                  src={src}
                  alt=""
                  fill
                  unoptimized={isApiMediaUrl(src)}
                  sizes="120px"
                  className="object-cover"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
