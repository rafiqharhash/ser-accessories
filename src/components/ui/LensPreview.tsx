import Image from "next/image";
import { cn } from "@/lib/cn";

export interface LensPreviewProps {
  text?: string;
  photo?: string;
  alt: string;
  /** Shown when neither text nor photo is set. */
  emptyLabel?: string;
  className?: string;
  /** Render only the circular lens (no strap), e.g. for thumbnails. */
  bare?: boolean;
}

function textSize(length: number): string {
  if (length <= 3) return "34cqw";
  if (length <= 6) return "24cqw";
  if (length <= 9) return "18cqw";
  return "14cqw";
}

/** Circular "lens" showing customization text or a photo, between two strap segments. */
export function LensPreview({
  text,
  photo,
  alt,
  emptyLabel,
  className,
  bare,
}: LensPreviewProps) {
  const trimmed = text?.trim();

  const lens = (
    <div
      role="img"
      aria-label={alt}
      style={{ containerType: "inline-size" }}
      className={cn(
        "relative aspect-square shrink-0 overflow-hidden rounded-full bg-ink",
        bare
          ? "w-full border border-gold/70 shadow-none"
          : "w-[46%] border-2 border-gold shadow-[0_0_0_4px_var(--color-charcoal),0_0_0_5px_var(--color-gold-dark),0_10px_30px_-10px_var(--color-gold)]",
      )}
    >
      {photo ? (
        <Image src={photo} alt="" fill unoptimized className="object-cover" />
      ) : trimmed ? (
        <span
          style={{ fontSize: textSize(trimmed.length) }}
          className="absolute inset-0 flex items-center justify-center px-[10%] text-center font-heading leading-tight break-words text-gold-light"
        >
          {trimmed}
        </span>
      ) : (
        emptyLabel && (
          <span className="absolute inset-0 flex items-center justify-center px-[14%] text-center text-[8cqw] leading-snug text-muted">
            {emptyLabel}
          </span>
        )
      )}
      {/* glass sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full bg-linear-to-br from-cream/25 via-transparent to-transparent"
      />
    </div>
  );

  if (bare) {
    return (
      <div className={cn("inline-flex items-center justify-center", className)}>
        {lens}
      </div>
    );
  }

  return (
    <div className={cn("flex w-full items-center justify-center", className)}>
      <span
        aria-hidden="true"
        className="h-3 flex-1 rounded-s-full bg-linear-to-l from-gold-dark/70 to-charcoal"
      />
      {lens}
      <span
        aria-hidden="true"
        className="h-3 flex-1 rounded-e-full bg-linear-to-r from-gold-dark/70 to-charcoal"
      />
    </div>
  );
}
