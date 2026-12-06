const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_DIMENSION = 480;

export type ImageError = "invalidFile" | "tooLarge" | "readError";

export class ImageProcessingError extends Error {
  constructor(public readonly code: ImageError) {
    super(code);
  }
}

/**
 * Reads an image file and returns a square-cropped, downscaled JPEG data URL.
 * Keeps the cart small enough for localStorage and stays fully client-side.
 */
export async function processPhoto(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new ImageProcessingError("invalidFile");
  if (file.size > MAX_FILE_BYTES) throw new ImageProcessingError("tooLarge");

  const url = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new ImageProcessingError("readError"));
      element.src = url;
    });

    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const sx = (image.naturalWidth - side) / 2;
    const sy = (image.naturalHeight - side) / 2;
    const size = Math.min(MAX_DIMENSION, side);

    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    if (!context) throw new ImageProcessingError("readError");
    context.drawImage(image, sx, sy, side, side, 0, 0, size, size);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}
