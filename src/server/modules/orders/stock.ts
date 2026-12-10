import { Prisma } from "@/generated/prisma/client";
import type { Tx } from "@/server/db/connection";
import {
  adjustVariantStock,
  type ProductVariantGroupDoc,
} from "@/server/db/models/Product";
import type { OrderItemDoc } from "@/server/db/models/Order";
import { jsonArray } from "@/server/db/models/_util";

export type VariantType = "size" | "material" | "color";

export interface VariantQty {
  productId: string;
  type: VariantType;
  key: string;
  qty: number;
}

/**
 * Locks product rows for the rest of the transaction (`SELECT … FOR UPDATE`), always in
 * id order so concurrent checkouts cannot deadlock each other.
 */
export async function lockProducts(tx: Tx, productIds: Iterable<string>): Promise<void> {
  const ids = Array.from(new Set(productIds)).sort();
  if (ids.length === 0) return;
  await tx.$queryRaw`SELECT id FROM products WHERE id IN (${Prisma.join(ids)}) ORDER BY id FOR UPDATE`;
}

/** Locks one order row for the rest of the transaction. */
export async function lockOrder(tx: Tx, orderId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId} FOR UPDATE`;
}

/**
 * Applies per-variant stock changes. The product rows must already be locked.
 * Returns the first change that could not be applied (unknown value or not enough stock),
 * or null when every change was written. `delta` multiplies each quantity (-1 take, +1 give back).
 */
export async function applyVariantStock(
  tx: Tx,
  changes: Iterable<VariantQty>,
  delta: 1 | -1,
  options: { skipMissing?: boolean } = {},
): Promise<VariantQty | null> {
  const byProduct = new Map<string, VariantQty[]>();
  for (const change of changes) {
    const list = byProduct.get(change.productId) ?? [];
    list.push(change);
    byProduct.set(change.productId, list);
  }
  if (byProduct.size === 0) return null;

  const rows = await tx.product.findMany({
    where: { id: { in: Array.from(byProduct.keys()) } },
    select: { id: true, variants: true },
  });
  const variantsById = new Map(
    rows.map((row) => [row.id, jsonArray<ProductVariantGroupDoc>(row.variants)]),
  );

  for (const [productId, list] of byProduct) {
    let variants = variantsById.get(productId);
    if (!variants) {
      if (options.skipMissing) continue;
      return list[0];
    }
    let changed = false;
    for (const change of list) {
      const next = adjustVariantStock(
        variants,
        change.type,
        change.key,
        delta * change.qty,
      );
      if (!next) {
        if (options.skipMissing) continue;
        return change;
      }
      variants = next;
      changed = true;
    }
    if (changed) {
      await tx.product.update({
        where: { id: productId },
        data: { variants: variants as unknown as Prisma.InputJsonValue },
      });
    }
  }
  return null;
}

/** Totals per product and per variant value for a list of order lines. */
export function tallyItems(items: OrderItemDoc[]): {
  products: Map<string, number>;
  variants: Map<string, VariantQty>;
} {
  const products = new Map<string, number>();
  const variants = new Map<string, VariantQty>();

  for (const item of items) {
    const pid = item.productId;
    products.set(pid, (products.get(pid) ?? 0) + item.quantity);

    for (const type of ["size", "material", "color"] as const) {
      const key = item.variant?.[type];
      if (!key) continue;
      const compound = `${pid}::${type}::${key}`;
      const prev = variants.get(compound);
      variants.set(compound, {
        productId: pid,
        type,
        key,
        qty: (prev?.qty ?? 0) + item.quantity,
      });
    }
  }

  return { products, variants };
}

/**
 * Puts the stock of these order lines back: overall product stock, and per-variant stock
 * where the variant value tracks stock. Products that no longer exist are skipped.
 */
export async function restoreStockForItems(tx: Tx, items: OrderItemDoc[]): Promise<void> {
  const { products, variants } = tallyItems(items);
  await lockProducts(tx, products.keys());

  for (const [productId, qty] of products) {
    await tx.product.updateMany({
      where: { id: productId },
      data: { stock: { increment: qty } },
    });
  }

  await applyVariantStock(tx, variants.values(), 1, { skipMissing: true });
}
