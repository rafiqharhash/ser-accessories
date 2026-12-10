import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

export function FinalCta() {
  const t = useTranslations("Home.finalCta");
  return (
    <section className="bg-espresso text-canvas">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-6 px-6 py-24 text-center md:px-8">
        <h2 className="reveal max-w-[680px] text-section text-canvas">{t("title")}</h2>
        <p className="max-w-[560px] text-lg text-[#d9cfbf]">{t("text")}</p>
        <Link
          href="/#personalise"
          className="lift inline-flex h-12 items-center rounded-lg bg-canvas px-6 font-semibold text-espresso"
        >
          {t("cta")}
        </Link>
      </div>
    </section>
  );
}
