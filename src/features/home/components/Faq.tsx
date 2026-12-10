import { useTranslations } from "next-intl";

export function Faq() {
  const t = useTranslations("Home.faq");
  const items = ([1, 2, 3, 4, 5] as const).map((n) => ({ q: t(`q${n}`), a: t(`a${n}`) }));

  return (
    <section
      id="faq"
      className="mx-auto grid max-w-6xl scroll-mt-28 gap-12 px-6 py-24 md:px-8 lg:grid-cols-[1fr_2fr] lg:gap-16"
    >
      <h2 className="reveal text-section">{t("title")}</h2>
      <div className="flex flex-col border-b border-espresso/12">
        {items.map((item, index) => (
          <details
            key={item.q}
            open={index === 0}
            className="group reveal border-t border-espresso/12 py-6"
          >
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 rounded text-lg font-medium [&::-webkit-details-marker]:hidden">
              {item.q}
              <svg
                aria-hidden="true"
                viewBox="0 0 20 20"
                className="size-5 shrink-0 text-gold-deep transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-open:rotate-45"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path d="M4 10h12M10 4v12" />
              </svg>
            </summary>
            <p className="pt-3 text-umber">{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
