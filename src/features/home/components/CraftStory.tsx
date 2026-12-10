import Image from "next/image";
import { useTranslations } from "next-intl";

export function CraftStory() {
  const t = useTranslations("Home.craft");
  return (
    <section
      id="craft"
      className="mx-auto flex max-w-6xl flex-col gap-12 px-6 py-24 md:px-8"
    >
      <div className="reveal relative aspect-[4/3] overflow-hidden rounded-2xl bg-sunken md:aspect-[16/9]">
        <Image
          src="/images/craft-bench.svg"
          alt={t("imageAlt")}
          fill
          sizes="(min-width: 1152px) 1088px, 100vw"
          className="object-cover"
        />
      </div>
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-16">
        <h2 className="reveal text-section">{t("title")}</h2>
        <div className="reveal flex flex-col gap-4 text-umber">
          <p>{t("p1")}</p>
          <p>{t("p2")}</p>
        </div>
      </div>
    </section>
  );
}
