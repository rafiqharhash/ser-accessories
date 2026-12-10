import { z } from "zod";
import type { OrderStatus } from "@/server/db/models/Order";

export const ORDER_STATUSES = [
  "pending_payment",
  "payment_review",
  "confirmed",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
] as const satisfies readonly OrderStatus[];

export const objectIdSchema = z
  .string()
  .trim()
  .regex(/^[0-9a-fA-F]{24}$/, "INVALID_ORDER_ID");

export const adminOrdersQuerySchema = z.object({
  status: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((value) => {
      if (!value) return [] as OrderStatus[];
      const rawList = Array.isArray(value)
        ? value.flatMap((v) => v.split(","))
        : value.split(",");
      return rawList
        .map((v) => v.trim())
        .filter((v): v is OrderStatus =>
          (ORDER_STATUSES as readonly string[]).includes(v),
        );
    }),
  paymentMethod: z
    .enum(["instapay", "vodafone_cash"])
    .optional()
    .or(z.literal("").transform(() => undefined)),
  governorate: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
  dateFrom: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  dateTo: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  search: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
  sort: z
    .enum(["newest", "oldest", "totalDesc", "totalAsc"])
    .optional()
    .default("newest"),
  page: z.coerce.number().int().min(1).max(1000).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
});

export type AdminOrdersQuery = z.infer<typeof adminOrdersQuerySchema>;

export const statusTransitionSchema = z.object({
  toStatus: z.enum(ORDER_STATUSES),
  version: z.number().int().min(1),
  reason: z
    .string()
    .trim()
    .max(500)
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
  courier: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
  trackingNumber: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v === "" ? undefined : v)),
});

export type StatusTransitionInput = z.infer<typeof statusTransitionSchema>;

export const addInternalNoteSchema = z.object({
  text: z.string().trim().min(1, "NOTE_REQUIRED").max(1000),
});

export type AddInternalNoteInput = z.infer<typeof addInternalNoteSchema>;
