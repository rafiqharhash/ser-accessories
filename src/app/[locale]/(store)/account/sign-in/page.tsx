import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthCard } from "@/features/account/components/AuthCard";
import { SignInForm } from "@/features/account/components/SignInForm";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCurrentCustomer } from "@/server/auth/customer/session";
import { accountMetadata } from "../meta";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ next?: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return accountMetadata(locale, "signIn", "/account/sign-in");
}

export default async function SignInPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { next } = await searchParams;
  setRequestLocale(locale as Locale);
  if (await getCurrentCustomer()) redirect(`/${locale}/account`);
  const t = await getTranslations("Account");

  return (
    <AuthCard
      eyebrow={t("eyebrow")}
      title={t("signInTitle")}
      intro={t("signInIntro")}
      footer={
        <>
          {t("noAccount")}{" "}
          <Link
            href="/account/register"
            className="font-medium text-espresso underline underline-offset-4 hover:text-gold-deep"
          >
            {t("createAccount")}
          </Link>
        </>
      }
    >
      <SignInForm next={next} />
    </AuthCard>
  );
}
