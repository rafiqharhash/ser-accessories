import Image from "next/image";
import { cn } from "@/shared/utils/cn";

export interface MonogramPreviewProps {
  /** Initials or a short word, debossed in gold foil. */
  text?: string;
  /** A customer photo or logo, shown as an embossed patch. */
  photo?: string;
  alt: string;
  /** Shown when neither text nor photo is set. */
  emptyLabel?: string;
  className?: string;
  /** Compact square tag without the strap, e.g. for cart thumbnails. */
  bare?: boolean;
}

function textSize(length: number): string {
  if (length <= 3) return "26cqw";
  if (length <= 6) return "16cqw";
  if (length <= 9) return "12cqw";
  return "9cqw";
}

/** A stitched leather tag previewing the customer's initials or photo. */
export function MonogramPreview({
  text,
  photo,
  alt,
  emptyLabel,
  className,
  bare,
}: MonogramPreviewProps) {
  const trimmed = text?.trim();

  return (
    <div className={cn("flex w-full items-center justify-center", className)}>
      <div
        role="img"
        aria-label={alt}
        style={{ containerType: "inline-size" }}
        className={cn(
          "relative shrink-0 overflow-hidden bg-[#7b3f1e] shadow-[0_10px_30px_rgb(43_29_20/0.25)]",
          bare
            ? "aspect-square w-full rounded-lg"
            : "aspect-[3/2] w-full max-w-sm rounded-2xl",
        )}
      >
        {/* hand stitching */}
        <span
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute border-2 border-dashed border-thread/80",
            bare ? "inset-[6%] rounded-md" : "inset-[5%] rounded-xl",
          )}
        />
        {photo ? (
          <span className="absolute inset-[14%] overflow-hidden rounded-lg ring-1 ring-black/20">
            <Image
              src={photo}
              alt=""
              fill
              unoptimized
              className="object-cover sepia-[0.35]"
            />
          </span>
        ) : trimmed ? (
          <span
            style={{ fontSize: textSize(trimmed.length) }}
            className="absolute inset-0 flex items-center justify-center px-[12%] text-center leading-none font-medium tracking-[0.12em] break-words text-[#d2ae68] [text-shadow:0_1px_0_rgb(0_0_0/0.35)]"
          >
            {trimmed}
          </span>
        ) : (
          emptyLabel && (
            <span className="absolute inset-0 flex items-center justify-center px-[16%] text-center text-[6cqw] leading-snug text-thread">
              {emptyLabel}
            </span>
          )
        )}
      </div>
    </div>
  );
}
