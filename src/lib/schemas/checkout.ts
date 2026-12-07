import { z } from "zod";
import { isValidS3KeyForPurpose } from "@/lib/schemas/upload";

export const EGYPT_PHONE_REGEX = /^01[0125]\d{8}$/;

/**
 * Converts Arabic-Indic (٠-٩) and Extended Arabic-Indic (۰-۹) digits to ASCII,
 * strips whitespace/separators, and normalizes +20 / 0020 prefixes into 01XXXXXXXXX.
 */
export function normalizeEgyptianPhone(raw: string): string {
  const ascii = raw
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[\s\-().]+/g, "");

  if (/^00201[0125]\d{8}$/.test(ascii)) {
    return ascii.slice(3);
  }
  if (/^\+201[0125]\d{8}$/.test(ascii)) {
    return ascii.slice(2);
  }
  if (/^201[0125]\d{8}$/.test(ascii)) {
    return ascii.slice(1);
  }
  return ascii;
}

export const customerSchema = z.object({
  name: z.string().trim().min(2, "NAME_REQUIRED").max(120),
  phone: z
    .string()
    .trim()
    .transform(normalizeEgyptianPhone)
    .refine((value) => EGYPT_PHONE_REGEX.test(value), {
      message: "INVALID_PHONE",
    }),
  email: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value === "" ? undefined : value))
    .pipe(z.string().email("INVALID_EMAIL").max(254).optional()),
  address: z.string().trim().min(5, "ADDRESS_REQUIRED").max(300),
  governorate: z.string().trim().min(2, "GOVERNORATE_REQUIRED").max(100),
});

export const checkoutItemSchema = z.object({
  productId: z
    .string()
    .trim()
    .regex(/^[0-9a-fA-F]{24}$/),
  quantity: z.number().int().min(1).max(50),
  variant: z
    .object({
      size: z.string().trim().max(50).optional(),
      material: z.string().trim().max(50).optional(),
      color: z.string().trim().max(50).optional(),
    })
    .optional(),
  customization: z
    .discriminatedUnion("type", [
      z.object({
        type: z.literal("text"),
        text: z.string().trim().min(1).max(60),
      }),
      z.object({
        type: z.literal("photo"),
        photoKey: z
          .string()
          .trim()
          .refine((key) => isValidS3KeyForPurpose(key, "custom-photo"), {
            message: "INVALID_CUSTOM_PHOTO_KEY",
          }),
      }),
    ])
    .optional(),
});

export const createOrderSchema = z.object({
  idempotencyKey: z.string().trim().min(12).max(128),
  customer: customerSchema,
  paymentMethod: z.enum(["instapay", "vodafone_cash"]),
  receiptKey: z
    .string()
    .trim()
    .refine((key) => isValidS3KeyForPurpose(key, "receipt"), {
      message: "INVALID_RECEIPT_KEY",
    }),
  couponCode: z
    .string()
    .trim()
    .max(40)
    .optional()
    .transform((value) => (value ? value.toUpperCase() : undefined)),
  notes: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((value) => (value === "" ? undefined : value)),
  website: z.string().max(200).optional(),
  items: z.array(checkoutItemSchema).min(1).max(50),
});

export const couponValidateSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .transform((value) => value.toUpperCase()),
  subtotal: z.number().finite().min(0),
});

export const trackOrderSchema = z.object({
  orderNumber: z
    .string()
    .trim()
    .min(4)
    .max(40)
    .transform((value) => value.toUpperCase()),
  phone: z
    .string()
    .trim()
    .transform(normalizeEgyptianPhone)
    .refine((value) => EGYPT_PHONE_REGEX.test(value), {
      message: "INVALID_PHONE",
    }),
});

export const reuploadReceiptSchema = z
  .object({
    receiptKey: z
      .string()
      .trim()
      .refine((key) => isValidS3KeyForPurpose(key, "receipt"), {
        message: "INVALID_RECEIPT_KEY",
      }),
    token: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === "" ? undefined : v)),
    phone: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? normalizeEgyptianPhone(v) : undefined))
      .refine((v) => !v || EGYPT_PHONE_REGEX.test(v), {
        message: "INVALID_PHONE",
      }),
  })
  .refine((data) => Boolean(data.token || data.phone), {
    message: "AUTH_REQUIRED",
  });

export type CustomerInput = z.infer<typeof customerSchema>;
export type CheckoutItemInput = z.infer<typeof checkoutItemSchema>;
export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type CouponValidateInput = z.infer<typeof couponValidateSchema>;
export type TrackOrderInput = z.infer<typeof trackOrderSchema>;
export type ReuploadReceiptInput = z.infer<typeof reuploadReceiptSchema>;

export function calculateOrderTotals(params: {
  subtotal: number;
  shippingZoneFee: number;
  freeShippingThreshold?: number;
  discount: number;
}): {
  subtotal: number;
  shippingFee: number;
  discount: number;
  total: number;
} {
  const subtotal = Math.max(0, Math.round(params.subtotal));
  const discount = Math.min(Math.max(0, Math.round(params.discount)), subtotal);
  const qualifiesForFreeShipping =
    params.freeShippingThreshold !== undefined &&
    subtotal >= params.freeShippingThreshold;
  const shippingFee = qualifiesForFreeShipping
    ? 0
    : Math.max(0, Math.round(params.shippingZoneFee));
  const total = Math.max(0, subtotal - discount + shippingFee);

  return { subtotal, shippingFee, discount, total };
}
