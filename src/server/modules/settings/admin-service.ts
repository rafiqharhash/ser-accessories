import { AppError } from "@/server/errors";
import { revalidateTag } from "next/cache";
import type { AuthenticatedAdmin } from "@/server/auth/admin/guard";
import { CACHE_TAGS } from "@/server/cache-tags";
import { connectDB } from "@/server/db/connection";
import { deleteS3Objects } from "@/server/storage/s3";
import type { SettingsUpdateInput } from "@/shared/schemas/admin-catalog";
import { CouponModel } from "@/server/db/models/Coupon";
import { OrderModel, type OrderDoc } from "@/server/db/models/Order";
import { ProductModel } from "@/server/db/models/Product";
import { SettingsModel, type SettingsDoc } from "@/server/db/models/Settings";
import { logError } from "@/server/logger";
import type { LocalizedText } from "@/shared/types/product";

export interface AdminSettingsDTO {
  instapayHandle: string;
  vodafoneCashNumber: string;
  whatsappNumber: string;
  contactEmail: string;
  freeShippingThreshold?: number;
  staleOrderExpiryHours: number;
  storeName: LocalizedText;
  announcementBar: LocalizedText;
  version: number;
  allowTestDataReset: boolean;
}

export function isTestDataResetAllowed(): boolean {
  return (
    process.env.ALLOW_TEST_DATA_RESET === "true" && process.env.NODE_ENV !== "production"
  );
}

function serializeSettings(doc: SettingsDoc | null): AdminSettingsDTO {
  return {
    instapayHandle: doc?.instapayHandle ?? "",
    vodafoneCashNumber: doc?.vodafoneCashNumber ?? "",
    whatsappNumber: doc?.whatsappNumber ?? "",
    contactEmail: doc?.contactEmail ?? "",
    ...(doc?.freeShippingThreshold !== undefined
      ? { freeShippingThreshold: doc.freeShippingThreshold }
      : {}),
    staleOrderExpiryHours: doc?.staleOrderExpiryHours ?? 72,
    storeName: {
      ar: doc?.storeName?.ar ?? "",
      en: doc?.storeName?.en ?? "",
    },
    announcementBar: {
      ar: doc?.announcementBar?.ar ?? "",
      en: doc?.announcementBar?.en ?? "",
    },
    version: doc?.version ?? 1,
    allowTestDataReset: isTestDataResetAllowed(),
  };
}

export async function getAdminSettings(): Promise<AdminSettingsDTO> {
  await connectDB();
  const doc = await SettingsModel.findOne({ singletonKey: "default" })
    .lean<SettingsDoc | null>()
    .exec();

  return serializeSettings(doc);
}

export async function updateAdminSettings(
  input: SettingsUpdateInput,
  admin: AuthenticatedAdmin,
): Promise<AdminSettingsDTO> {
  await connectDB();

  // Normalize Egyptian mobile 01XXXXXXXXX -> 201XXXXXXXXX for wa.me links.
  const normalizedWhatsapp = input.whatsappNumber.startsWith("0")
    ? `2${input.whatsappNumber}`
    : input.whatsappNumber;

  const current = await SettingsModel.findOne({ singletonKey: "default" })
    .lean<SettingsDoc | null>()
    .exec();

  const setFields: Record<string, unknown> = {
    instapayHandle: input.instapayHandle,
    vodafoneCashNumber: input.vodafoneCashNumber,
    whatsappNumber: normalizedWhatsapp,
    contactEmail: input.contactEmail.toLowerCase(),
    staleOrderExpiryHours: input.staleOrderExpiryHours ?? 72,
    storeName: {
      ar: input.storeName?.ar ?? "",
      en: input.storeName?.en ?? "",
    },
    announcementBar: {
      ar: input.announcementBar?.ar ?? "",
      en: input.announcementBar?.en ?? "",
    },
    updatedBy: admin.id,
  };

  const unsetFields: Record<string, 1> = {};
  if (input.freeShippingThreshold !== undefined && input.freeShippingThreshold !== null) {
    setFields.freeShippingThreshold = input.freeShippingThreshold;
  } else {
    unsetFields.freeShippingThreshold = 1;
  }

  if (!current) {
    const created = await SettingsModel.create({
      singletonKey: "default",
      ...setFields,
      version: 1,
    });
    revalidateTag(CACHE_TAGS.settings, "max");
    return serializeSettings(created.toObject() as SettingsDoc);
  }

  const updated = await SettingsModel.findOneAndUpdate(
    {
      singletonKey: "default",
      $or: [
        { version: input.version },
        ...(input.version === 1 ? [{ version: { $exists: false } }] : []),
      ],
    },
    {
      $set: setFields,
      ...(Object.keys(unsetFields).length > 0 ? { $unset: unsetFields } : {}),
      $inc: { version: 1 },
    },
    { new: true },
  )
    .lean<SettingsDoc | null>()
    .exec();

  if (!updated) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  revalidateTag(CACHE_TAGS.settings, "max");
  return serializeSettings(updated);
}

/**
 * Deletes all orders and their private S3 files (`receipts/`, `custom/`),
 * restores product + variant stock for non-restored orders, and resets coupon usage.
 * Strictly gated by ALLOW_TEST_DATA_RESET=true in non-production environments.
 */
export async function resetTestOrdersAndRestoreStock(): Promise<{
  deletedOrders: number;
  deletedS3Objects: number;
}> {
  if (!isTestDataResetAllowed()) {
    throw new AppError("TEST_RESET_DISABLED", 403);
  }

  const db = await connectDB();
  const s3Keys: string[] = [];
  let deletedOrders = 0;

  const session = await db.startSession();
  try {
    await session.withTransaction(async () => {
      const orders = await OrderModel.find({}).session(session).lean<OrderDoc[]>().exec();

      const productRestore = new Map<string, number>();
      const variantRestore = new Map<
        string,
        {
          productId: string;
          type: "size" | "material" | "color";
          key: string;
          qty: number;
        }
      >();

      for (const order of orders) {
        if (order.receiptKey) s3Keys.push(order.receiptKey);
        for (const oldReceipt of order.receiptHistory ?? []) {
          if (oldReceipt.key) s3Keys.push(oldReceipt.key);
        }
        for (const item of order.items ?? []) {
          if (item.customization?.type === "photo" && item.customization.photoKey) {
            s3Keys.push(item.customization.photoKey);
          }

          if (order.status !== "cancelled" && !order.stockRestored) {
            const pid = item.productId.toString();
            productRestore.set(pid, (productRestore.get(pid) ?? 0) + item.quantity);

            for (const variantType of ["size", "material", "color"] as const) {
              const valKey = item.variant?.[variantType];
              if (!valKey) continue;
              const compound = `${pid}::${variantType}::${valKey}`;
              const prev = variantRestore.get(compound);
              variantRestore.set(compound, {
                productId: pid,
                type: variantType,
                key: valKey,
                qty: (prev?.qty ?? 0) + item.quantity,
              });
            }
          }
        }
      }

      for (const [productId, qty] of productRestore.entries()) {
        await ProductModel.updateOne(
          { _id: productId },
          { $inc: { stock: qty } },
          { session },
        ).exec();
      }

      for (const req of variantRestore.values()) {
        await ProductModel.updateOne(
          { _id: req.productId },
          { $inc: { "variants.$[grp].values.$[val].stock": req.qty } },
          {
            session,
            arrayFilters: [
              { "grp.type": req.type },
              { "val.key": req.key, "val.stock": { $type: "number" } },
            ],
          },
        ).exec();
      }

      await CouponModel.updateMany({}, { $set: { usedCount: 0 } }, { session }).exec();

      const deleteRes = await OrderModel.deleteMany({}, { session }).exec();
      deletedOrders = deleteRes.deletedCount ?? 0;
    });
  } finally {
    await session.endSession();
  }

  let deletedS3Objects = 0;
  if (s3Keys.length > 0) {
    try {
      deletedS3Objects = await deleteS3Objects(s3Keys);
    } catch (error) {
      logError("Failed to delete some S3 test objects:", error);
    }
  }

  revalidateTag(CACHE_TAGS.products, "max");
  return { deletedOrders, deletedS3Objects };
}
