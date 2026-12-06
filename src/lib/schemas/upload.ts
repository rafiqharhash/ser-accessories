import { z } from "zod";

export type UploadPurpose = "receipt" | "custom-photo" | "product-image" | "banner-image";

export const UPLOAD_RULES = {
  receipt: {
    prefix: "receipts",
    maxSize: 5 * 1024 * 1024, // 5 MB
    allowedTypes: ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const,
  },
  "custom-photo": {
    prefix: "custom",
    maxSize: 10 * 1024 * 1024, // 10 MB
    allowedTypes: ["image/jpeg", "image/png", "image/webp"] as const,
  },
  "product-image": {
    prefix: "products",
    maxSize: 8 * 1024 * 1024, // 8 MB
    allowedTypes: ["image/jpeg", "image/png", "image/webp"] as const,
  },
  "banner-image": {
    prefix: "banners",
    maxSize: 8 * 1024 * 1024, // 8 MB
    allowedTypes: ["image/jpeg", "image/png", "image/webp"] as const,
  },
} as const;

export const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export const presignRequestSchema = z
  .object({
    purpose: z.enum(["receipt", "custom-photo", "product-image", "banner-image"]),
    contentType: z.string().trim().min(1).max(100),
    size: z.number().int().positive(),
  })
  .superRefine((data, ctx) => {
    const rule = UPLOAD_RULES[data.purpose];
    if (!(rule.allowedTypes as readonly string[]).includes(data.contentType)) {
      ctx.addIssue({
        code: "custom",
        path: ["contentType"],
        message: "UNSUPPORTED_FILE_TYPE",
      });
    }
    if (data.size > rule.maxSize) {
      ctx.addIssue({
        code: "custom",
        path: ["size"],
        message: "FILE_TOO_LARGE",
      });
    }
  });

export type PresignRequestInput = z.infer<typeof presignRequestSchema>;

const RECEIPT_KEY_REGEX =
  /^receipts\/\d{4}\/\d{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp|pdf)$/i;
const CUSTOM_KEY_REGEX =
  /^custom\/\d{4}\/\d{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;
const PRODUCT_KEY_REGEX =
  /^products\/\d{4}\/\d{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;
const BANNER_KEY_REGEX =
  /^banners\/\d{4}\/\d{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

export function isValidS3KeyForPurpose(key: string, purpose: UploadPurpose): boolean {
  switch (purpose) {
    case "receipt":
      return RECEIPT_KEY_REGEX.test(key);
    case "custom-photo":
      return CUSTOM_KEY_REGEX.test(key);
    case "product-image":
      return PRODUCT_KEY_REGEX.test(key);
    case "banner-image":
      return BANNER_KEY_REGEX.test(key);
  }
}

export function isPublicMediaKey(key: string): boolean {
  return PRODUCT_KEY_REGEX.test(key) || BANNER_KEY_REGEX.test(key);
}

export function toPublicMediaUrl(keyOrPath: string): string {
  if (keyOrPath.startsWith("/")) return keyOrPath;
  if (isPublicMediaKey(keyOrPath)) return `/api/media/${keyOrPath}`;
  return keyOrPath;
}
