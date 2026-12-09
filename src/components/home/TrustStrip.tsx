import { useTranslations } from "next-intl";

const icons = {
  payment: <path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.500 7-10V6l-7-3Zm-3 9 2 2 4-4" />,
  shipping: (
    <path d="M3 7h11v9H3V7Zm11 3h4l3 3v3h-7v-6ZM7 19a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3Zm10 0a1.500 1.500 0 1 0 0-3 1.500 1.500 0 0 0 0 3Z" />
  ),
  support: <path d="M4 5h16v11H9l-5 4V5Z" />,
} as const;

export function TrustStrip() {
  const t = useTranslations("Trust");
  const items = (["payment", "shipping", "support"] as const).map((key) => ({
    key,
    title: t(`${key}.title`),
    text: t(`${key}.text`),
  }));

  return (
    <section className="border-y border-gold/25 bg-charcoal">
      <ul className="mx-auto grid max-w-6xl gap-8 px-6 py-10 md:grid-cols-3">
        {items.map((item) => (
          <li key={item.key} className="flex items-start gap-4">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="size-9 shrink-0 text-gold"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              {icons[item.key]}
            </svg>
            <div>
              <h2 className="mb-1 text-product font-semibold text-gold-light ltr:tracking-[0.04em] rtl:font-bold">
                {item.title}
              </h2>
              <p className="text-small text-cream/80">{item.text}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
