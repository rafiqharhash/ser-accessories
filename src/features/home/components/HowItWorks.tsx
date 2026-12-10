import { useTranslations } from "next-intl";
import { buttonStyles } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { formatNumber } from "@/shared/utils/format";

export function HowItWorks({ locale }: { locale: string }) {
  const t = useTranslations("Home.steps");
  const steps = ([1, 2, 3] as const).map((n) => ({
    n,
    title: t(`s${n}Title`),
    text: t(`s${n}Text`),
  }));

  return (
    <section className="bg-sunken">
      <div className="mx-auto flex max-w-6xl flex-col gap-12 px-6 py-24 md:px-8">
        <div className="flex max-w-[680px] flex-col gap-3">
          <p className="type-eyebrow">{t("eyebrow")}</p>
          <h2 className="reveal text-section">{t("title")}</h2>
        </div>
        <ol className="grid gap-6 md:grid-cols-3 md:gap-8">
          {steps.map((step) => (
            <li
              key={step.n}
              className="reveal flex flex-col gap-4 rounded-2xl bg-canvas p-8"
            >
              <span
                aria-hidden="true"
                className="font-heading text-5xl leading-none text-gold"
              >
                {formatNumber(step.n, locale)}
              </span>
              <h3 className="font-body text-lg font-medium">{step.title}</h3>
              <p className="text-small text-umber">{step.text}</p>
            </li>
          ))}
        </ol>
        <div>
          <Link href="/shop" className={buttonStyles("primary", "lg")}>
            {t("cta")}
          </Link>
        </div>
      </div>
    </section>
  );
}
