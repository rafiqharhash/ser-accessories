import { AppError } from "@/server/errors";
import { revalidateTag } from "next/cache";
import type { AuthenticatedAdmin } from "@/server/auth/admin/guard";
import { CACHE_TAGS } from "@/server/cache-tags";
import { getDb, TX_OPTIONS } from "@/server/db/connection";
import { deleteS3Objects } from "@/server/storage/s3";
import type { SettingsUpdateInput } from "@/shared/schemas/admin-catalog";
import { ORDER_WITH_ITEMS, toOrderDoc } from "@/server/db/models/Order";
import {
  SETTINGS_ID,
  toSettingsDoc,
  type SettingsDoc,
} from "@/server/db/models/Settings";
import { restoreStockForItems } from "@/server/modules/orders/stock";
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
  const row = await getDb().settings.findUnique({ where: { id: SETTINGS_ID } });
  return serializeSettings(row ? toSettingsDoc(row) : null);
}

export async function updateAdminSettings(
  input: SettingsUpdateInput,
  admin: AuthenticatedAdmin,
): Promise<AdminSettingsDTO> {
  const db = getDb();

  // Normalize Egyptian mobile 01XXXXXXXXX -> 201XXXXXXXXX for wa.me links.
  const normalizedWhatsapp = input.whatsappNumber.startsWith("0")
    ? `2${input.whatsappNumber}`
    : input.whatsappNumber;

  const fields = {
    instapayHandle: input.instapayHandle,
    vodafoneCashNumber: input.vodafoneCashNumber,
    whatsappNumber: normalizedWhatsapp,
    contactEmail: input.contactEmail.toLowerCase(),
    staleOrderExpiryHours: input.staleOrderExpiryHours ?? 72,
    storeNameAr: input.storeName?.ar ?? "",
    storeNameEn: input.storeName?.en ?? "",
    announcementBarAr: input.announcementBar?.ar ?? "",
    announcementBarEn: input.announcementBar?.en ?? "",
    freeShippingThreshold: input.freeShippingThreshold ?? null,
    updatedBy: admin.id,
  };

  const current = await db.settings.findUnique({
    where: { id: SETTINGS_ID },
    select: { id: true },
  });

  if (!current) {
    const created = await db.settings.create({
      data: { id: SETTINGS_ID, ...fields, version: 1 },
    });
    revalidateTag(CACHE_TAGS.settings, "max");
    return serializeSettings(toSettingsDoc(created));
  }

  const result = await db.settings.updateMany({
    where: { id: SETTINGS_ID, version: input.version },
    data: { ...fields, version: { increment: 1 } },
  });

  if (result.count === 0) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  const updated = await db.settings.findUnique({ where: { id: SETTINGS_ID } });
  revalidateTag(CACHE_TAGS.settings, "max");
  return serializeSettings(updated ? toSettingsDoc(updated) : null);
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

  const s3Keys: string[] = [];

  const deletedOrders = await getDb().$transaction(async (tx) => {
    const rows = await tx.order.findMany({ include: ORDER_WITH_ITEMS });
    const orders = rows.map(toOrderDoc);
    const itemsToRestore = [];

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
          itemsToRestore.push(item);
        }
      }
    }

    await restoreStockForItems(tx, itemsToRestore);
    await tx.coupon.updateMany({ data: { usedCount: 0 } });

    // Order lines are removed with their orders (ON DELETE CASCADE).
    const deleteRes = await tx.order.deleteMany({});
    return deleteRes.count;
  }, TX_OPTIONS);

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
