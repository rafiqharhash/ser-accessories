import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdminLoginForm } from "@/features/admin/components/AdminLoginForm";
import { LanguageSwitcher } from "@/features/site/components/LanguageSwitcher";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getAdminSession } from "@/server/auth/admin/session";
import { Wordmark } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  const session = await getAdminSession();
  if (session) {
    redirect(`/${locale}/admin`);
  }

  const [{ next }, t, tBrand] = await Promise.all([
    searchParams,
    getTranslations("Admin"),
    getTranslations("Brand"),
  ]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-6 py-16">
      <div className="mb-8 flex items-center justify-between gap-4">
        <Link href="/" className="inline-flex items-center gap-3">
          <Wordmark className="text-3xl leading-9" />
          <span className="sr-only">{tBrand("name")}</span>
        </Link>
        <LanguageSwitcher />
      </div>

      <Card>
        <CardHeader className="space-y-2 pb-4">
          <p className="type-eyebrow">{t("login.eyebrow")}</p>
          <CardTitle className="text-2xl font-bold">{t("login.title")}</CardTitle>
          <p className="text-small text-espresso/80">{t("login.subtitle")}</p>
        </CardHeader>
        <CardBody className="pb-6">
          <AdminLoginForm locale={locale} nextPath={next} />
        </CardBody>
      </Card>

      <div className="mt-6 text-center">
        <Link
          href="/"
          className="text-sm text-umber transition-colors duration-300 hover:text-gold-deep"
        >
          {t("backToStore")}
        </Link>
      </div>
    </main>
  );
}
