import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/shared/utils/cn";

export function AccountLink({
  customerName,
  className,
}: {
  customerName?: string;
  className?: string;
}) {
  const t = useTranslations("Nav");
  const signedIn = Boolean(customerName);

  return (
    <Link
      href={signedIn ? "/account" : "/account/sign-in"}
      aria-label={signedIn ? t("account") : t("signIn")}
      title={signedIn ? customerName : t("signIn")}
      className={cn(
        "size-11 items-center justify-center rounded-lg text-espresso transition-colors duration-300 hover:bg-espresso/5 hover:text-gold-deep",
        className,
      )}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-[22px]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      >
        <circle cx="12" cy="8" r="3.5" />
        <path d="M5 20c.8-3.5 3.6-5.5 7-5.5s6.2 2 7 5.5" />
        {signedIn && (
          <circle cx="18.5" cy="5.5" r="2" fill="var(--color-gold)" stroke="none" />
        )}
      </svg>
    </Link>
  );
}
