import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { buildPageMetadata } from "@/server/seo";

type Key = "signIn" | "register" | "verify" | "forgot" | "reset" | "account";

/** Account pages are private: titled, but kept out of search results. */
export async function accountMetadata(
  locale: string,
  key: Key,
  pathname: string,
): Promise<Metadata> {
  const t = await getTranslations({
    locale: locale as Locale,
    namespace: "Account.meta",
  });
  return buildPageMetadata({
    locale: locale as Locale,
    pathname,
    title: t(key),
    description: t("description"),
    noIndex: true,
  });
}
