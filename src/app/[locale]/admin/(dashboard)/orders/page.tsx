import { setRequestLocale } from "next-intl/server";
import { AdminOrdersClient } from "@/components/admin/AdminOrdersClient";
import type { Locale } from "@/i18n/routing";
import { getActiveShippingZones } from "@/lib/data/shipping-zones";
import { listAdminOrders } from "@/lib/orders/admin-service";
import { adminOrdersQuerySchema } from "@/lib/schemas/admin-orders";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale }, rawSearch] = await Promise.all([params, searchParams]);
  setRequestLocale(locale as Locale);

  const parsed = adminOrdersQuerySchema.safeParse(rawSearch);
  const query = parsed.success
    ? parsed.data
    : {
        status: [],
        governorate: undefined,
        search: undefined,
        sort: "newest" as const,
        page: 1,
        limit: 20,
      };

  const [ordersResult, zones] = await Promise.all([
    listAdminOrders(query),
    getActiveShippingZones(),
  ]);

  return (
    <AdminOrdersClient
      initialItems={ordersResult.items}
      initialPagination={ordersResult.pagination}
      initialQuery={query}
      zones={zones}
    />
  );
}
