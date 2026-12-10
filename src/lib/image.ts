import { UPLOAD_RULES, type UploadPurpose } from "@/lib/schemas/upload";

const MAX_CUSTOM_INPUT_BYTES = 25 * 1024 * 1024;
const HEIC_MIME_TYPES = new Set([
  "image/heic",
  "image/heif",
  "image/heic-sequence",
  "image/heif-sequence",
]);

export type ImageError = "invalidFile" | "tooLarge" | "readError" | "unsupportedHeic";

export class ImageProcessingError extends Error {
  constructor(public readonly code: ImageError) {
    super(code);
  }
}

export function isApiMediaUrl(src: string | undefined): boolean {
  return Boolean(src?.startsWith("/api/media/"));
}

export function isHeicFile(file: File): boolean {
  const mime = file.type.toLowerCase();
  if (HEIC_MIME_TYPES.has(mime)) return true;
  return /\.(heic|heif)$/i.test(file.name);
}

export function isImageLikeFile(file: File): boolean {
  return file.type.startsWith("image/") || isHeicFile(file);
}

interface DecodedImage {
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, targetW: number, targetH: number) => void;
  cleanup: () => void;
}

async function decodeImageForCanvas(file: File): Promise<DecodedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, targetW, targetH) => ctx.drawImage(bitmap, 0, 0, targetW, targetH),
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall back to HTMLImageElement below.
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () =>
        reject(
          new ImageProcessingError(isHeicFile(file) ? "unsupportedHeic" : "readError"),
        );
      element.src = objectUrl;
    });

    return {
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      draw: (ctx, targetW, targetH) => ctx.drawImage(img, 0, 0, targetW, targetH),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (error) {
    URL.revokeObjectURL(objectUrl);
    throw error;
  }
}

function encodeCanvasBlob(
  canvas: HTMLCanvasElement,
  mime: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

function replaceExtension(filename: string, ext: "jpg" | "webp"): string {
  const base = filename.replace(/\.[^.]+$/, "").trim() || "upload";
  return `${base}.${ext}`;
}

export async function compressImageFile(
  file: File,
  options: {
    maxDimension: number;
    preferredMime: "image/jpeg" | "image/webp";
    quality?: number;
    maxBytes?: number;
  },
): Promise<File> {
  if (!isImageLikeFile(file)) {
    throw new ImageProcessingError("invalidFile");
  }

  const decoded = await decodeImageForCanvas(file);
  try {
    const { width, height } = decoded;
    if (!width || !height) {
      throw new ImageProcessingError("readError");
    }

    const scale = Math.min(1, options.maxDimension / Math.max(width, height));
    const targetW = Math.max(1, Math.round(width * scale));
    const targetH = Math.max(1, Math.round(height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new ImageProcessingError("readError");
    }

    let outputMime: "image/jpeg" | "image/webp" = options.preferredMime;
    const initialQuality = options.quality ?? 0.85;

    if (outputMime === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, targetW, targetH);
    }
    decoded.draw(ctx, targetW, targetH);

    let blob = await encodeCanvasBlob(canvas, outputMime, initialQuality);
    // Some older Safari versions cannot encode WebP; fall back cleanly to JPEG.
    if ((!blob || blob.type !== outputMime) && outputMime === "image/webp") {
      outputMime = "image/jpeg";
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, targetW, targetH);
      decoded.draw(ctx, targetW, targetH);
      blob = await encodeCanvasBlob(canvas, "image/jpeg", initialQuality);
    }

    if (!blob) {
      throw new ImageProcessingError("readError");
    }

    if (options.maxBytes && blob.size > options.maxBytes) {
      const retry = await encodeCanvasBlob(canvas, outputMime, 0.72);
      if (retry) blob = retry;
    }

    if (options.maxBytes && blob.size > options.maxBytes) {
      throw new ImageProcessingError("tooLarge");
    }

    const ext = outputMime === "image/webp" ? "webp" : "jpg";
    return new File([blob], replaceExtension(file.name, ext), {
      type: outputMime,
      lastModified: Date.now(),
    });
  } finally {
    decoded.cleanup();
  }
}

/**
 * Normalizes and downscales images client-side before S3 presign/upload:
 * - PDF receipts pass through untouched (up to 5 MB).
 * - Receipts & custom photos: max 2000px, JPEG/WebP (~0.85 quality).
 * - Admin product/banner images: max 1600px WebP (~0.85 quality).
 */
export async function prepareUploadFile(
  file: File,
  purpose: UploadPurpose,
): Promise<File> {
  const rule = UPLOAD_RULES[purpose];

  if (purpose === "receipt" && file.type === "application/pdf") {
    if (file.size <= 0 || file.size > rule.maxSize) {
      throw new ImageProcessingError("tooLarge");
    }
    return file;
  }

  if (!isImageLikeFile(file)) {
    throw new ImageProcessingError("invalidFile");
  }

  const maxDimension =
    purpose === "product-image" || purpose === "banner-image" ? 1600 : 2000;
  const preferredMime =
    purpose === "product-image" || purpose === "banner-image"
      ? "image/webp"
      : "image/jpeg";

  return compressImageFile(file, {
    maxDimension,
    preferredMime,
    quality: 0.85,
    maxBytes: rule.maxSize,
  });
}

/**
 * Validates, converts HEIC if supported by the browser, and downscales
 * custom bracelet photos to max 2000px JPEG for crisp lens preview + fast upload.
 */
export async function prepareCustomizerPhoto(file: File): Promise<File> {
  if (!isImageLikeFile(file)) {
    throw new ImageProcessingError("invalidFile");
  }
  if (file.size > MAX_CUSTOM_INPUT_BYTES) {
    throw new ImageProcessingError("tooLarge");
  }
  return prepareUploadFile(file, "custom-photo");
}

/** Backwards-compatible wrapper used by tests/callers. */
export async function validatePhoto(file: File): Promise<void> {
  await prepareCustomizerPhoto(file);
}
