import { redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FormAlert } from "@/features/account/components/AuthCard";
import { ChangePasswordForm } from "@/features/account/components/ChangePasswordForm";
import { OrderHistory } from "@/features/account/components/OrderHistory";
import { ProfileForm } from "@/features/account/components/ProfileForm";
import { SignOutButton } from "@/features/account/components/SignOutButton";
import type { Locale } from "@/i18n/routing";
import { getCurrentCustomer } from "@/server/auth/customer/session";
import { listCustomerOrders } from "@/server/modules/customers/service";
import { accountMetadata } from "./meta";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ welcome?: string; reset?: string }>;
};

export async function generateMetadata({ params }: Props) {
  const { locale } = await params;
  return accountMetadata(locale, "account", "/account");
}

export default async function AccountPage({ params, searchParams }: Props) {
  const { locale } = await params;
  const { welcome, reset } = await searchParams;
  setRequestLocale(locale as Locale);

  const customer = await getCurrentCustomer();
  if (!customer)
    redirect(`/${locale}/account/sign-in?next=${encodeURIComponent("/account")}`);

  const [t, orders] = await Promise.all([
    getTranslations("Account"),
    listCustomerOrders(customer),
  ]);

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-12 px-6 py-16 md:px-8">
      <header className="flex flex-wrap items-end justify-between gap-6">
        <div className="flex flex-col gap-3">
          <p className="enter type-eyebrow">{t("eyebrow")}</p>
          <h1 className="enter text-section [animation-delay:80ms]">
            {t("greeting", { name: customer.name.split(" ")[0] })}
          </h1>
        </div>
        <SignOutButton />
      </header>

      {welcome && <FormAlert tone="success">{t("verifiedNotice")}</FormAlert>}
      {reset && <FormAlert tone="success">{t("resetNotice")}</FormAlert>}

      <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
        <section
          aria-labelledby="orders-title"
          className="flex flex-col gap-4 rounded-2xl rounded-xl border border-espresso/12 bg-surface p-6 sm:p-8"
        >
          <h2 id="orders-title" className="text-3xl">
            {t("ordersTitle")}
          </h2>
          <OrderHistory orders={orders} />
        </section>

        <div className="flex flex-col gap-8">
          <section
            aria-labelledby="profile-title"
            className="flex flex-col gap-4 rounded-2xl rounded-xl border border-espresso/12 bg-surface p-6 sm:p-8"
          >
            <h2 id="profile-title" className="text-3xl">
              {t("profileTitle")}
            </h2>
            <ProfileForm name={customer.name} email={customer.email} />
          </section>
          <section
            aria-labelledby="password-title"
            className="flex flex-col gap-4 rounded-2xl rounded-xl border border-espresso/12 bg-surface p-6 sm:p-8"
          >
            <h2 id="password-title" className="text-3xl">
              {t("passwordTitle")}
            </h2>
            <ChangePasswordForm />
          </section>
        </div>
      </div>
    </div>
  );
}
