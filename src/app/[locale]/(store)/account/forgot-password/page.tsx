import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthCard } from "@/features/account/components/AuthCard";
import { ForgotPasswordForm } from "@/features/account/components/ForgotPasswordForm";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { accountMetadata } from "../meta";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return accountMetadata(locale, "forgot", "/account/forgot-password");
}

export default async function ForgotPasswordPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Account");

  return (
    <AuthCard
      eyebrow={t("eyebrow")}
      title={t("forgotTitle")}
      intro={t("forgotIntro")}
      footer={
        <Link
          href="/account/sign-in"
          className="font-medium text-espresso underline underline-offset-4 hover:text-gold-deep"
        >
          {t("backToSignIn")}
        </Link>
      }
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
