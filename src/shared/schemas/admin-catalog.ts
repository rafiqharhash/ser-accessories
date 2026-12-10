import { PRODUCT_CATEGORIES } from "@/shared/types/product";
import { z } from "zod";
import { strongPasswordSchema } from "./password";
import { EGYPT_PHONE_REGEX, normalizeEgyptianPhone } from "./checkout";
import { isValidS3KeyForPurpose } from "./upload";

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, "INVALID_ID");

const localizedRequiredSchema = z.object({
  ar: z.string().trim().min(1).max(2000),
  en: z.string().trim().min(1).max(2000),
});

const localizedOptionalSchema = z.object({
  ar: z.string().trim().max(300).optional().default(""),
  en: z.string().trim().max(300).optional().default(""),
});

export const productImageInputSchema = z.object({
  url: z.string().trim().min(1).max(300),
  key: z
    .string()
    .trim()
    .optional()
    .refine((k) => !k || isValidS3KeyForPurpose(k, "product-image"), {
      message: "INVALID_PRODUCT_IMAGE_KEY",
    }),
  alt: localizedOptionalSchema.optional(),
});

export const productVariantValueInputSchema = z.object({
  key: z.string().trim().min(1).max(60),
  label: z.object({
    ar: z.string().trim().min(1).max(100),
    en: z.string().trim().min(1).max(100),
  }),
  priceDelta: z.number().finite().nullable().optional(),
  stock: z.number().int().min(0).nullable().optional(),
});

export const productVariantGroupInputSchema = z.object({
  type: z.enum(["size", "material", "color"]),
  values: z.array(productVariantValueInputSchema).min(1),
});

export const adminProductsQuerySchema = z.object({
  search: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
  category: z
    .enum(PRODUCT_CATEGORIES)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  active: z.enum(["all", "active", "inactive"]).optional().default("all"),
  lowStock: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export const adminProductInputSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .min(2)
      .max(120)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "INVALID_SLUG"),
    category: z.enum(PRODUCT_CATEGORIES),
    name: z.object({
      ar: z.string().trim().min(1).max(160),
      en: z.string().trim().min(1).max(160),
    }),
    description: localizedRequiredSchema,
    price: z.number().finite().min(0),
    compareAtPrice: z.number().finite().min(0).nullable().optional(),
    images: z.array(productImageInputSchema).min(1, "IMAGE_REQUIRED").max(12),
    variants: z.array(productVariantGroupInputSchema).max(3).default([]),
    stock: z.number().int().min(0),
    isCustomizable: z.boolean().default(false),
    customization: z.object({
      allowText: z.boolean().default(false),
      allowPhoto: z.boolean().default(false),
      maxChars: z.number().int().min(0).max(60).default(0),
    }),
    active: z.boolean().default(true),
    featured: z.boolean().default(false),
    sortOrder: z.number().int().min(0).max(10000).default(0),
  })
  .superRefine((data, ctx) => {
    const seenTypes = new Set<string>();
    for (const group of data.variants) {
      if (seenTypes.has(group.type)) {
        ctx.addIssue({
          code: "custom",
          path: ["variants"],
          message: "DUPLICATE_VARIANT_GROUP",
        });
      }
      seenTypes.add(group.type);

      const seenKeys = new Set<string>();
      for (const val of group.values) {
        if (seenKeys.has(val.key)) {
          ctx.addIssue({
            code: "custom",
            path: ["variants"],
            message: "DUPLICATE_VARIANT_KEY",
          });
        }
        seenKeys.add(val.key);
      }
    }

    if (data.isCustomizable) {
      if (!data.customization.allowText && !data.customization.allowPhoto) {
        ctx.addIssue({
          code: "custom",
          path: ["customization"],
          message: "CUSTOMIZATION_OPTION_REQUIRED",
        });
      }
      if (data.customization.allowText && data.customization.maxChars < 1) {
        ctx.addIssue({
          code: "custom",
          path: ["customization", "maxChars"],
          message: "MAX_CHARS_REQUIRED",
        });
      }
    }
  });

export const updateProductSchema = adminProductInputSchema.safeExtend({
  version: z.number().int().min(1),
});

export const quickStockSchema = z.object({
  stock: z.number().int().min(0),
  version: z.number().int().min(1),
});

export const updateShippingZoneSchema = z.object({
  fee: z.number().finite().min(0),
  active: z.boolean(),
  version: z.number().int().min(1),
});

export const bulkShippingFeeSchema = z.object({
  ids: z.array(objectIdSchema).min(1).max(50),
  fee: z.number().finite().min(0),
});

export const couponInputSchema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(2)
      .max(40)
      .regex(/^[A-Z0-9_-]+$/, "INVALID_COUPON_CODE"),
    type: z.enum(["percent", "fixed"]),
    value: z.number().finite().positive(),
    minSubtotal: z.number().finite().min(0).nullable().optional(),
    expiresAt: z.string().trim().nullable().optional(),
    usageLimit: z.number().int().min(1).nullable().optional(),
    active: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.type === "percent" && (data.value < 1 || data.value > 100)) {
      ctx.addIssue({
        code: "custom",
        path: ["value"],
        message: "PERCENT_RANGE",
      });
    }
    if (data.expiresAt) {
      const time = Date.parse(data.expiresAt);
      if (Number.isNaN(time)) {
        ctx.addIssue({
          code: "custom",
          path: ["expiresAt"],
          message: "INVALID_DATE",
        });
      }
    }
  });

export const updateCouponSchema = couponInputSchema.safeExtend({
  version: z.number().int().min(1),
});

export const bannerInputSchema = z.object({
  title: z.object({
    ar: z.string().trim().min(1).max(160),
    en: z.string().trim().min(1).max(160),
  }),
  subtitle: localizedOptionalSchema.optional(),
  image: z.string().trim().min(1).max(300),
  imageKey: z
    .string()
    .trim()
    .optional()
    .refine((k) => !k || isValidS3KeyForPurpose(k, "banner-image"), {
      message: "INVALID_BANNER_IMAGE_KEY",
    }),
  link: z.string().trim().max(300).optional().default(""),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).optional(),
});

export const updateBannerSchema = bannerInputSchema.extend({
  version: z.number().int().min(1),
});

export const reorderBannersSchema = z.object({
  orderedIds: z.array(objectIdSchema).min(1).max(100),
});

export const settingsUpdateSchema = z.object({
  instapayHandle: z.string().trim().min(3).max(120),
  vodafoneCashNumber: z
    .string()
    .trim()
    .transform(normalizeEgyptianPhone)
    .refine((v) => EGYPT_PHONE_REGEX.test(v), "INVALID_PHONE"),
  whatsappNumber: z
    .string()
    .trim()
    .transform(normalizeEgyptianPhone)
    .refine((v) => EGYPT_PHONE_REGEX.test(v), "INVALID_PHONE"),
  contactEmail: z.string().trim().email().max(254),
  freeShippingThreshold: z.number().finite().min(0).nullable().optional(),
  staleOrderExpiryHours: z.number().int().min(1).max(720).default(72),
  storeName: localizedOptionalSchema.optional(),
  announcementBar: localizedOptionalSchema.optional(),
  version: z.number().int().min(1),
});

export { strongPasswordSchema };

export const adminUsernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,32}$/, "USERNAME_INVALID");

export const ADMIN_ROLES = ["owner", "staff"] as const;

export const createAdminSchema = z.object({
  username: adminUsernameSchema,
  name: z.string().trim().min(2).max(100),
  email: z
    .union([z.literal(""), z.string().trim().toLowerCase().email().max(254)])
    .optional()
    .transform((v) => v || undefined),
  role: z.enum(ADMIN_ROLES).default("staff"),
  password: strongPasswordSchema,
});

export const updateAdminSchema = z
  .object({
    active: z.boolean().optional(),
    role: z.enum(ADMIN_ROLES).optional(),
    newPassword: strongPasswordSchema.optional(),
  })
  .refine(
    (d) => d.active !== undefined || d.role !== undefined || d.newPassword !== undefined,
    {
      message: "NO_CHANGES",
    },
  );

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: strongPasswordSchema,
});

export const testDataResetSchema = z.object({
  confirmation: z.literal("RESET"),
});

export type AdminProductsQuery = z.infer<typeof adminProductsQuerySchema>;
export type AdminProductInput = z.infer<typeof adminProductInputSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
export type CouponInput = z.infer<typeof couponInputSchema>;
export type UpdateCouponInput = z.infer<typeof updateCouponSchema>;
export type BannerInput = z.infer<typeof bannerInputSchema>;
export type UpdateBannerInput = z.infer<typeof updateBannerSchema>;
export type SettingsUpdateInput = z.infer<typeof settingsUpdateSchema>;
export type CreateAdminInput = z.input<typeof createAdminSchema>;
export type UpdateAdminInput = z.infer<typeof updateAdminSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
