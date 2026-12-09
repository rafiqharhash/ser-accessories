import Image from "next/image";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdminLoginForm } from "@/components/admin/AdminLoginForm";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getAdminSession } from "@/lib/auth/session";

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
          <Image
            src="/logo.png"
            alt={tBrand("logoAlt")}
            width={40}
            height={40}
            className="size-10 object-contain"
          />
          <span className="font-heading text-product font-semibold text-gold ltr:tracking-[0.06em] ltr:uppercase rtl:font-bold">
            {tBrand("name")}
          </span>
        </Link>
        <LanguageSwitcher />
      </div>

      <Card>
        <CardHeader className="space-y-2 pb-4">
          <p className="type-eyebrow text-gold">{t("login.eyebrow")}</p>
          <CardTitle className="text-2xl font-bold">{t("login.title")}</CardTitle>
          <p className="text-small text-cream/80">{t("login.subtitle")}</p>
        </CardHeader>
        <CardBody className="pb-6">
          <AdminLoginForm locale={locale} nextPath={next} />
        </CardBody>
      </Card>

      <div className="mt-6 text-center">
        <Link
          href="/"
          className="text-sm text-muted transition-colors duration-300 hover:text-gold"
        >
          {t("backToStore")}
        </Link>
      </div>
    </main>
  );
}
