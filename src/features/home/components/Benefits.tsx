import { useTranslations } from "next-intl";

export function Benefits() {
  const t = useTranslations("Home.benefits");
  const items = ([1, 2, 3, 4] as const).map((n) => ({
    title: t(`b${n}Title`),
    text: t(`b${n}Text`),
  }));

  return (
    <section className="mx-auto flex max-w-6xl flex-col gap-12 px-6 py-24 md:px-8">
      <h2 className="reveal max-w-[680px] text-section">{t("title")}</h2>
      <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((item) => (
          <li
            key={item.title}
            className="reveal flex flex-col gap-3 border-t border-gold/60 pt-6"
          >
            <h3 className="font-body text-lg font-medium">{item.title}</h3>
            <p className="text-small text-umber">{item.text}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
