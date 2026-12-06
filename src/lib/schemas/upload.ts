import { z } from "zod";

export type UploadPurpose = "receipt" | "custom-photo";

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
} as const;

export const MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export const presignRequestSchema = z
  .object({
    purpose: z.enum(["receipt", "custom-photo"]),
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

export function isValidS3KeyForPurpose(key: string, purpose: UploadPurpose): boolean {
  return purpose === "receipt" ? RECEIPT_KEY_REGEX.test(key) : CUSTOM_KEY_REGEX.test(key);
}
