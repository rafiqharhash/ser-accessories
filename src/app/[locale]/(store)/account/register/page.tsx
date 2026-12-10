import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthCard } from "@/features/account/components/AuthCard";
import { RegisterForm } from "@/features/account/components/RegisterForm";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCurrentCustomer } from "@/server/auth/customer/session";
import { accountMetadata } from "../meta";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return accountMetadata(locale, "register", "/account/register");
}

export default async function RegisterPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  if (await getCurrentCustomer()) redirect(`/${locale}/account`);
  const t = await getTranslations("Account");

  return (
    <AuthCard
      eyebrow={t("eyebrow")}
      title={t("registerTitle")}
      intro={t("registerIntro")}
      footer={
        <>
          {t("haveAccount")}{" "}
          <Link
            href="/account/sign-in"
            className="font-medium text-espresso underline underline-offset-4 hover:text-gold-deep"
          >
            {t("signIn")}
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
