import type { Coupon } from "@/generated/prisma/client";
import { opt } from "./_util";

export type CouponType = "percent" | "fixed";

export interface CouponDoc {
  _id: string;
  code: string;
  type: CouponType;
  value: number;
  minSubtotal?: number;
  expiresAt?: Date;
  usageLimit?: number;
  usedCount: number;
  active: boolean;
  version: number;
  updatedBy?: string;
  createdAt: Date;
  updatedAt: Date;
}

export function toCouponDoc(row: Coupon): CouponDoc {
  return {
    _id: row.id,
    code: row.code,
    type: row.type,
    value: row.value,
    minSubtotal: opt(row.minSubtotal),
    expiresAt: opt(row.expiresAt),
    usageLimit: opt(row.usageLimit),
    usedCount: row.usedCount,
    active: row.active,
    version: row.version,
    updatedBy: opt(row.updatedBy),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
