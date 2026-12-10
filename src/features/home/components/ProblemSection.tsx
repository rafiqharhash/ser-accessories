import { useTranslations } from "next-intl";

export function ProblemSection() {
  const t = useTranslations("Home.problem");
  return (
    <section className="bg-espresso text-canvas">
      <div className="mx-auto grid max-w-6xl gap-12 px-6 py-24 md:px-8 lg:grid-cols-2 lg:gap-16">
        <h2 className="reveal text-section text-canvas">{t("title")}</h2>
        <div className="reveal flex flex-col gap-6 text-lg text-[#d9cfbf]">
          <p>{t("p1")}</p>
          <p>{t("p2")}</p>
        </div>
      </div>
    </section>
  );
}
