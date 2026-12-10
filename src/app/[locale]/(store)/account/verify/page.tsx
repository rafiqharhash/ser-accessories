import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthCard } from "@/features/account/components/AuthCard";
import { VerifyEmail } from "@/features/account/components/VerifyEmail";
import type { Locale } from "@/i18n/routing";
import { accountMetadata } from "../meta";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return accountMetadata(locale, "verify", "/account/verify");
}

export default async function VerifyPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { token } = await searchParams;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("Account");

  return (
    <AuthCard eyebrow={t("eyebrow")} title={t("verifyTitle")} intro={t("verifyIntro")}>
      <VerifyEmail token={token} />
    </AuthCard>
  );
}
