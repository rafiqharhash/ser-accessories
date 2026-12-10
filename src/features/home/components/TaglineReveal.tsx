import { useTranslations } from "next-intl";

/**
 * Large type moment. Each word inks in from a muted tone as it crosses the viewport
 * (CSS scroll timelines; browsers without them, and reduced motion, show full colour).
 */
export function TaglineReveal() {
  const t = useTranslations("Home");
  const words = t("tagline").split(" ");

  return (
    <section aria-label={t("tagline")} className="mx-auto max-w-6xl px-6 py-24 md:px-8">
      <p
        aria-hidden="true"
        className="max-w-[880px] font-heading text-5xl leading-none font-semibold md:text-6xl"
      >
        {words.map((word, index) => (
          <span
            key={`${word}-${index}`}
            className="reveal-word"
            style={{
              animationRange: `cover ${20 + index * 3}% cover ${26 + index * 3}%`,
            }}
          >
            {word}
            {index < words.length - 1 ? " " : ""}
          </span>
        ))}
      </p>
    </section>
  );
}
