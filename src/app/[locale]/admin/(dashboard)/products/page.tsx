import { setRequestLocale } from "next-intl/server";
import { AdminProductsClient } from "@/features/admin/components/AdminProductsClient";
import type { Locale } from "@/i18n/routing";
import { listAdminProducts } from "@/server/modules/catalog/admin-service";
import { requireAdminPage } from "@/server/auth/admin/guard";
import { adminProductsQuerySchema } from "@/shared/schemas/admin-catalog";

export const dynamic = "force-dynamic";

export default async function AdminProductsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ locale }, rawSearch] = await Promise.all([params, searchParams]);
  setRequestLocale(locale as Locale);

  const admin = await requireAdminPage(locale);
  const parsed = adminProductsQuerySchema.safeParse(rawSearch);
  const query = parsed.success
    ? parsed.data
    : {
        search: undefined,
        category: undefined,
        active: "all" as const,
        lowStock: false,
        page: 1,
        limit: 20,
      };

  const result = await listAdminProducts(query);

  return (
    <AdminProductsClient
      initialItems={result.items}
      initialPagination={result.pagination}
      initialQuery={query}
      adminRole={admin.role}
    />
  );
}
