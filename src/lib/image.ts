const MAX_FILE_BYTES = 10 * 1024 * 1024;

export function isApiMediaUrl(src: string | undefined): boolean {
  return Boolean(src?.startsWith("/api/media/"));
}

export type ImageError = "invalidFile" | "tooLarge" | "readError";

export class ImageProcessingError extends Error {
  constructor(public readonly code: ImageError) {
    super(code);
  }
}

/**
 * Validates an uploaded photo (type, size, and that it actually decodes).
 * The file itself never leaves the browser.
 */
export async function validatePhoto(file: File): Promise<void> {
  if (!file.type.startsWith("image/")) throw new ImageProcessingError("invalidFile");
  if (file.size > MAX_FILE_BYTES) throw new ImageProcessingError("tooLarge");

  const url = URL.createObjectURL(file);
  try {
    await new Promise<void>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve();
      element.onerror = () => reject(new ImageProcessingError("readError"));
      element.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}
