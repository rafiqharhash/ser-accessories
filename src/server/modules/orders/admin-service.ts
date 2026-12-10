import { randomUUID } from "node:crypto";
import { AppError } from "@/server/errors";
import type { Prisma } from "@/generated/prisma/client";
import type { AuthenticatedAdmin } from "@/server/auth/admin/guard";
import { getDb, TX_OPTIONS } from "@/server/db/connection";
import { cancelOrderAndRestoreStock } from "./service";
import {
  ALLOWED_TRANSITIONS,
  getAllowedTransitionsForRole,
  requiresOwnerToCancel,
  requiresTransitionReason,
} from "@/shared/orders/workflow";
import { getPresignedDownloadUrl } from "@/server/storage/s3";
import type { AdminOrdersQuery } from "@/shared/schemas/admin-orders";
import type { AdminRole } from "@/server/db/models/AdminUser";
import {
  ORDER_WITH_ITEMS,
  statusHistoryEntry,
  storedStatusHistory,
  toOrderDoc,
  type OrderDoc,
  type OrderStatus,
  type PaymentMethod,
} from "@/server/db/models/Order";
import { jsonArray } from "@/server/db/models/_util";
import { lockOrder } from "./stock";
import type { LocalizedText } from "@/shared/types/product";

export interface AdminOrderListItemDTO {
  id: string;
  orderNumber: string;
  createdAt: string;
  customerName: string;
  customerPhone: string;
  governorate: string;
  governorateLabel?: LocalizedText;
  total: number;
  paymentMethod: PaymentMethod;
  status: OrderStatus;
  itemCount: number;
}

export interface AdminOrderItemDTO {
  productId: string;
  slug: string;
  name: LocalizedText;
  image: string;
  unitPrice: number;
  quantity: number;
  variant?: {
    size?: string;
    material?: string;
    color?: string;
  };
  customization?:
    | { type: "text"; text: string }
    | {
        type: "photo";
        photoUrl?: string;
        downloadUrl?: string;
        mediaUnavailable?: boolean;
      };
}

export interface AdminOrderDetailDTO {
  id: string;
  orderNumber: string;
  version: number;
  status: OrderStatus;
  allowedNextStatuses: OrderStatus[];
  stockRestored: boolean;
  createdAt: string;
  updatedAt: string;
  customer: {
    name: string;
    phone: string;
    email?: string;
    address: string;
    governorate: string;
    governorateLabel?: LocalizedText;
  };
  notes?: string;
  paymentMethod: PaymentMethod;
  receipt: {
    present: boolean;
    isPdf: boolean;
    url?: string;
    mediaUnavailable?: boolean;
  };
  receiptHistory: Array<{
    isPdf: boolean;
    url?: string;
    mediaUnavailable?: boolean;
    uploadedAt: string;
    replacedAt: string;
    rejectionReason?: string;
  }>;
  items: AdminOrderItemDTO[];
  subtotal: number;
  shippingFee: number;
  discount: number;
  total: number;
  couponCode?: string;
  tracking?: {
    courier?: string;
    trackingNumber?: string;
    shippedAt?: string;
  };
  internalNotes: Array<{
    id: string;
    text: string;
    authorId: string;
    authorName: string;
    createdAt: string;
  }>;
  statusHistory: Array<{
    fromStatus?: OrderStatus;
    status: OrderStatus;
    note?: string;
    changedBy?: string;
    changedByName?: string;
    changedAt: string;
  }>;
}

export interface AdminDashboardStatsDTO {
  awaitingReviewCount: number;
  todayOrdersCount: number;
  confirmedRevenueMonth: number;
  toShipCount: number;
  lowStockCount: number;
  lowStockProducts: Array<{
    id: string;
    slug: string;
    name: LocalizedText;
    stock: number;
  }>;
  needsAttention: AdminOrderListItemDTO[];
}

export function normalizeSearchDigits(raw: string): string {
  return raw
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0));
}

export function buildOrdersFilter(
  query: Partial<AdminOrdersQuery>,
): Prisma.OrderWhereInput {
  const filter: Prisma.OrderWhereInput = {};

  if (query.status && query.status.length > 0) {
    filter.status = { in: query.status };
  }
  if (query.paymentMethod) {
    filter.paymentMethod = query.paymentMethod;
  }
  if (query.governorate) {
    filter.governorate = query.governorate;
  }
  if (query.dateFrom || query.dateTo) {
    filter.createdAt = {
      ...(query.dateFrom ? { gte: new Date(`${query.dateFrom}T00:00:00.000Z`) } : {}),
      ...(query.dateTo ? { lte: new Date(`${query.dateTo}T23:59:59.999Z`) } : {}),
    };
  }

  const rawSearch = query.search?.trim();
  if (rawSearch) {
    // `contains` is case insensitive with MySQL's default utf8mb4 collation.
    const normalized = normalizeSearchDigits(rawSearch);
    const phoneDigits = normalized.replace(/[\s\-().+]+/g, "");
    const orClauses: Prisma.OrderWhereInput[] = [
      { orderNumber: { contains: normalized } },
      { customerName: { contains: rawSearch } },
      { customerPhone: { contains: normalized } },
    ];
    if (phoneDigits && phoneDigits !== normalized) {
      orClauses.push({ customerPhone: { contains: phoneDigits } });
    }
    filter.OR = orClauses;
  }

  return filter;
}

function serializeListItem(doc: OrderDoc): AdminOrderListItemDTO {
  return {
    id: doc._id.toString(),
    orderNumber: doc.orderNumber,
    createdAt: new Date(doc.createdAt).toISOString(),
    customerName: doc.customer.name,
    customerPhone: doc.customer.phone,
    governorate: doc.customer.governorate,
    ...(doc.customer.governorateLabel
      ? {
          governorateLabel: {
            ar: doc.customer.governorateLabel.ar,
            en: doc.customer.governorateLabel.en,
          },
        }
      : {}),
    total: doc.total,
    paymentMethod: doc.paymentMethod,
    status: doc.status,
    itemCount: (doc.items ?? []).reduce((sum, item) => sum + item.quantity, 0),
  };
}

export async function getAwaitingReviewCount(): Promise<number> {
  return getDb().order.count({ where: { status: "payment_review" } });
}

export async function getAdminDashboardStats(): Promise<AdminDashboardStatsDTO> {
  const db = getDb();

  const now = new Date();
  const startOfToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const startOfMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const [
    awaitingReviewCount,
    todayOrdersCount,
    revenueAgg,
    toShipCount,
    lowStockCount,
    lowStockRows,
    needsAttentionRows,
  ] = await Promise.all([
    db.order.count({ where: { status: "payment_review" } }),
    db.order.count({ where: { createdAt: { gte: startOfToday } } }),
    db.order.aggregate({
      _sum: { total: true },
      where: {
        createdAt: { gte: startOfMonth },
        status: { in: ["confirmed", "preparing", "shipped", "delivered"] },
      },
    }),
    db.order.count({ where: { status: { in: ["confirmed", "preparing"] } } }),
    db.product.count({ where: { active: true, stock: { lte: 3 } } }),
    db.product.findMany({
      where: { active: true, stock: { lte: 3 } },
      orderBy: [{ stock: "asc" }, { sortOrder: "asc" }],
      take: 8,
      select: { id: true, slug: true, nameAr: true, nameEn: true, stock: true },
    }),
    db.order.findMany({
      where: { status: "payment_review" },
      orderBy: { createdAt: "asc" },
      take: 10,
      include: ORDER_WITH_ITEMS,
    }),
  ]);

  return {
    awaitingReviewCount,
    todayOrdersCount,
    confirmedRevenueMonth: revenueAgg._sum.total ?? 0,
    toShipCount,
    lowStockCount,
    lowStockProducts: lowStockRows.map((row) => ({
      id: row.id,
      slug: row.slug,
      name: { ar: row.nameAr, en: row.nameEn },
      stock: row.stock,
    })),
    needsAttention: needsAttentionRows.map((row) => serializeListItem(toOrderDoc(row))),
  };
}

function getSortSpec(
  sort: AdminOrdersQuery["sort"],
): Prisma.OrderOrderByWithRelationInput[] {
  switch (sort) {
    case "oldest":
      return [{ createdAt: "asc" }];
    case "totalDesc":
      return [{ total: "desc" }, { createdAt: "desc" }];
    case "totalAsc":
      return [{ total: "asc" }, { createdAt: "desc" }];
    default:
      return [{ createdAt: "desc" }];
  }
}

export async function listAdminOrders(query: AdminOrdersQuery): Promise<{
  items: AdminOrderListItemDTO[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const db = getDb();
  const filter = buildOrdersFilter(query);
  const skip = (query.page - 1) * query.limit;

  const [total, rows] = await Promise.all([
    db.order.count({ where: filter }),
    db.order.findMany({
      where: filter,
      orderBy: getSortSpec(query.sort),
      skip,
      take: query.limit,
      include: ORDER_WITH_ITEMS,
    }),
  ]);

  return {
    items: rows.map((row) => serializeListItem(toOrderDoc(row))),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

function escapeCsvCell(value: string | number | undefined): string {
  const raw = value === undefined ? "" : String(value);
  // Neutralize spreadsheet formula prefixes (=, +, -, @, tab, CR).
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function exportAdminOrdersCsv(query: AdminOrdersQuery): Promise<string> {
  const orderRows = await getDb().order.findMany({
    where: buildOrdersFilter(query),
    orderBy: getSortSpec(query.sort),
    take: 5000,
    include: ORDER_WITH_ITEMS,
  });
  const docs = orderRows.map(toOrderDoc);

  const headers = [
    "Order Number",
    "Date",
    "Status",
    "Customer Name",
    "Phone",
    "Email",
    "Governorate",
    "Address",
    "Payment Method",
    "Subtotal",
    "Shipping Fee",
    "Discount",
    "Coupon",
    "Total",
    "Items Count",
  ];

  const rows = docs.map((doc) => {
    const itemCount = (doc.items ?? []).reduce((sum, item) => sum + item.quantity, 0);
    return [
      doc.orderNumber,
      new Date(doc.createdAt).toISOString(),
      doc.status,
      doc.customer.name,
      doc.customer.phone,
      doc.customer.email ?? "",
      doc.customer.governorate,
      doc.customer.address,
      doc.paymentMethod,
      doc.subtotal,
      doc.shippingFee,
      doc.discount,
      doc.couponCode ?? "",
      doc.total,
      itemCount,
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  // Prepend UTF-8 BOM so Arabic text opens cleanly in Microsoft Excel.
  return "\uFEFF" + [headers.map(escapeCsvCell).join(","), ...rows].join("\r\n");
}

async function signSafeUrl(
  key: string,
  options?: { downloadFilename?: string },
): Promise<{ url?: string; unavailable: boolean }> {
  try {
    const url = await getPresignedDownloadUrl(key, 300, options);
    return { url, unavailable: false };
  } catch {
    return { unavailable: true };
  }
}

export async function getAdminOrderDetail(
  orderId: string,
  adminRole: AdminRole,
): Promise<AdminOrderDetailDTO | null> {
  const row = await getDb().order.findUnique({
    where: { id: orderId },
    include: ORDER_WITH_ITEMS,
  });
  if (!row) return null;
  const doc = toOrderDoc(row);

  const [receiptResult, receiptHistory] = await Promise.all([
    doc.receiptKey
      ? signSafeUrl(doc.receiptKey)
      : Promise.resolve({ url: undefined, unavailable: false }),
    Promise.all(
      [...(doc.receiptHistory ?? [])].reverse().map(async (entry) => {
        const signed = await signSafeUrl(entry.key);
        return {
          isPdf: entry.key.toLowerCase().endsWith(".pdf"),
          url: signed.url,
          mediaUnavailable: signed.unavailable,
          uploadedAt: new Date(entry.uploadedAt).toISOString(),
          replacedAt: new Date(entry.replacedAt).toISOString(),
          ...(entry.rejectionReason ? { rejectionReason: entry.rejectionReason } : {}),
        };
      }),
    ),
  ]);

  const items: AdminOrderItemDTO[] = await Promise.all(
    (doc.items ?? []).map(async (item, index) => {
      let customization: AdminOrderItemDTO["customization"];

      if (item.customization) {
        if (item.customization.type === "text" && item.customization.text) {
          customization = { type: "text", text: item.customization.text };
        } else if (item.customization.type === "photo" && item.customization.photoKey) {
          const ext = item.customization.photoKey.split(".").pop() ?? "jpg";
          const [viewRes, downloadRes] = await Promise.all([
            signSafeUrl(item.customization.photoKey),
            signSafeUrl(item.customization.photoKey, {
              downloadFilename: `${doc.orderNumber}-item-${index + 1}.${ext}`,
            }),
          ]);
          customization = {
            type: "photo",
            photoUrl: viewRes.url,
            downloadUrl: downloadRes.url,
            mediaUnavailable: viewRes.unavailable || downloadRes.unavailable,
          };
        } else {
          customization = { type: "photo", mediaUnavailable: true };
        }
      }

      return {
        productId: item.productId.toString(),
        slug: item.slug,
        name: { ar: item.name.ar, en: item.name.en },
        image: item.image,
        unitPrice: item.unitPrice,
        quantity: item.quantity,
        ...(item.variant &&
        (item.variant.size || item.variant.material || item.variant.color)
          ? {
              variant: {
                ...(item.variant.size ? { size: item.variant.size } : {}),
                ...(item.variant.material ? { material: item.variant.material } : {}),
                ...(item.variant.color ? { color: item.variant.color } : {}),
              },
            }
          : {}),
        ...(customization ? { customization } : {}),
      };
    }),
  );

  return {
    id: doc._id.toString(),
    orderNumber: doc.orderNumber,
    version: doc.version ?? 1,
    status: doc.status,
    allowedNextStatuses: getAllowedTransitionsForRole(doc.status, adminRole),
    stockRestored: Boolean(doc.stockRestored),
    createdAt: new Date(doc.createdAt).toISOString(),
    updatedAt: new Date(doc.updatedAt).toISOString(),
    customer: {
      name: doc.customer.name,
      phone: doc.customer.phone,
      ...(doc.customer.email ? { email: doc.customer.email } : {}),
      address: doc.customer.address,
      governorate: doc.customer.governorate,
      ...(doc.customer.governorateLabel
        ? {
            governorateLabel: {
              ar: doc.customer.governorateLabel.ar,
              en: doc.customer.governorateLabel.en,
            },
          }
        : {}),
    },
    ...(doc.notes ? { notes: doc.notes } : {}),
    paymentMethod: doc.paymentMethod,
    receipt: {
      present: Boolean(doc.receiptKey),
      isPdf: Boolean(doc.receiptKey?.toLowerCase().endsWith(".pdf")),
      url: receiptResult.url,
      mediaUnavailable: receiptResult.unavailable,
    },
    receiptHistory,
    items,
    subtotal: doc.subtotal,
    shippingFee: doc.shippingFee,
    discount: doc.discount,
    total: doc.total,
    ...(doc.couponCode ? { couponCode: doc.couponCode } : {}),
    ...(doc.tracking?.courier || doc.tracking?.trackingNumber
      ? {
          tracking: {
            ...(doc.tracking.courier ? { courier: doc.tracking.courier } : {}),
            ...(doc.tracking.trackingNumber
              ? { trackingNumber: doc.tracking.trackingNumber }
              : {}),
            ...(doc.tracking.shippedAt
              ? { shippedAt: new Date(doc.tracking.shippedAt).toISOString() }
              : {}),
          },
        }
      : {}),
    internalNotes: (doc.internalNotes ?? []).map((note, idx) => ({
      id: note._id?.toString() ?? String(idx),
      text: note.text,
      authorId: note.authorId,
      authorName: note.authorName,
      createdAt: new Date(note.createdAt).toISOString(),
    })),
    statusHistory: (doc.statusHistory ?? []).map((entry) => ({
      ...(entry.fromStatus ? { fromStatus: entry.fromStatus } : {}),
      status: entry.status,
      ...(entry.note ? { note: entry.note } : {}),
      ...(entry.changedBy ? { changedBy: entry.changedBy } : {}),
      ...(entry.changedByName ? { changedByName: entry.changedByName } : {}),
      changedAt: new Date(entry.changedAt).toISOString(),
    })),
  };
}

export async function transitionAdminOrderStatus(params: {
  orderId: string;
  toStatus: OrderStatus;
  version: number;
  reason?: string;
  courier?: string;
  trackingNumber?: string;
  admin: AuthenticatedAdmin;
}): Promise<AdminOrderDetailDTO> {
  const db = getDb();
  const currentRow = await db.order.findUnique({ where: { id: params.orderId } });

  if (!currentRow) {
    throw new AppError("ORDER_NOT_FOUND", 404);
  }
  const current = toOrderDoc(currentRow);

  const currentVersion = current.version ?? 1;
  if (currentVersion !== params.version) {
    throw new AppError("VERSION_CONFLICT", 409);
  }

  const allowed = ALLOWED_TRANSITIONS[current.status] ?? [];
  if (!allowed.includes(params.toStatus)) {
    throw new AppError("INVALID_TRANSITION", 400);
  }

  if (
    params.toStatus === "cancelled" &&
    requiresOwnerToCancel(current.status) &&
    params.admin.role !== "owner"
  ) {
    throw new AppError("OWNER_REQUIRED_TO_CANCEL", 403);
  }

  if (
    requiresTransitionReason(current.status, params.toStatus) &&
    (!params.reason || params.reason.trim().length < 3)
  ) {
    throw new AppError("REASON_REQUIRED", 400);
  }

  if (params.toStatus === "cancelled") {
    await cancelOrderAndRestoreStock({
      orderId: params.orderId,
      expectedVersion: params.version,
      fromStatus: current.status,
      note: params.reason?.trim(),
      changedBy: params.admin.id,
      changedByName: params.admin.name,
    });
  } else {
    const data: Prisma.OrderUpdateManyMutationInput = {
      status: params.toStatus,
      version: { increment: 1 },
      paymentRejectionReason:
        current.status === "payment_review" && params.toStatus === "pending_payment"
          ? params.reason?.trim() || null
          : null,
      // Every status change bumps `version`, so the history read above is still current
      // whenever the version check below matches.
      statusHistory: [
        ...storedStatusHistory(currentRow),
        statusHistoryEntry({
          fromStatus: current.status,
          status: params.toStatus,
          note: params.reason?.trim() || undefined,
          changedBy: params.admin.id,
          changedByName: params.admin.name,
        }),
      ] as unknown as Prisma.InputJsonValue,
    };

    if (params.toStatus === "shipped" && (params.courier || params.trackingNumber)) {
      data.tracking = {
        ...(params.courier ? { courier: params.courier } : {}),
        ...(params.trackingNumber ? { trackingNumber: params.trackingNumber } : {}),
        shippedAt: new Date().toISOString(),
      };
    }

    const updated = await db.order.updateMany({
      where: { id: params.orderId, status: current.status, version: params.version },
      data,
    });

    if (updated.count === 0) {
      throw new AppError("VERSION_CONFLICT", 409);
    }
  }

  const refreshed = await getAdminOrderDetail(params.orderId, params.admin.role);
  if (!refreshed) {
    throw new AppError("ORDER_NOT_FOUND", 404);
  }
  return refreshed;
}

export async function addAdminInternalNote(params: {
  orderId: string;
  text: string;
  admin: AuthenticatedAdmin;
}): Promise<AdminOrderDetailDTO["internalNotes"]> {
  const updated = await getDb().$transaction(async (tx) => {
    await lockOrder(tx, params.orderId);
    const row = await tx.order.findUnique({
      where: { id: params.orderId },
      select: { internalNotes: true },
    });
    if (!row) return null;

    const notes = [
      ...jsonArray<Record<string, unknown>>(row.internalNotes),
      {
        id: randomUUID(),
        text: params.text.trim(),
        authorId: params.admin.id,
        authorName: params.admin.name,
        createdAt: new Date().toISOString(),
      },
    ];
    const saved = await tx.order.update({
      where: { id: params.orderId },
      data: { internalNotes: notes as unknown as Prisma.InputJsonValue },
    });
    return toOrderDoc(saved);
  }, TX_OPTIONS);

  if (!updated) {
    throw new AppError("ORDER_NOT_FOUND", 404);
  }

  return (updated.internalNotes ?? []).map((note, idx) => ({
    id: note._id?.toString() ?? String(idx),
    text: note.text,
    authorId: note.authorId,
    authorName: note.authorName,
    createdAt: new Date(note.createdAt).toISOString(),
  }));
}
