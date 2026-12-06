import Image from "next/image";
import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AdminLogoutButton } from "@/components/admin/AdminLogoutButton";
import { LanguageSwitcher } from "@/components/layout/LanguageSwitcher";
import {
  Badge,
  buttonStyles,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getAdminSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function AdminPlaceholderPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);

  const session = await getAdminSession();
  if (!session) {
    redirect(`/${locale}/admin/login`);
  }

  const [t, tBrand] = await Promise.all([
    getTranslations("Admin"),
    getTranslations("Brand"),
  ]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col justify-center px-6 py-16">
      <div className="mb-8 flex items-center justify-between gap-4">
        <Link href="/" className="inline-flex items-center gap-3">
          <Image
            src="/logo.png"
            alt={tBrand("logoAlt")}
            width={40}
            height={40}
            className="size-10 object-contain"
          />
          <span className="font-heading text-lg tracking-widest text-gold">
            {tBrand("name")}
          </span>
        </Link>
        <LanguageSwitcher />
      </div>

      <Card>
        <CardHeader className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-2xl">{t("title")}</CardTitle>
          <Badge variant="gold">{t(`roles.${session.role}`)}</Badge>
        </CardHeader>
        <CardBody className="space-y-4">
          <p className="font-heading text-xl text-cream">{t("comingSoon")}</p>
          <p className="text-cream/75">{t("placeholder")}</p>
          <div className="gold-line opacity-50" />
          <p className="text-sm text-muted">
            {t("signedInAs")}: <span className="text-cream">{session.name}</span>{" "}
            <span dir="ltr" className="text-gold-light">
              ({session.email})
            </span>
          </p>
        </CardBody>
        <CardFooter className="flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className={buttonStyles("ghost", "sm")}>
            {t("backToStore")}
          </Link>
          <AdminLogoutButton />
        </CardFooter>
      </Card>
    </main>
  );
}
