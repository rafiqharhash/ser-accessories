import { useTranslations } from "next-intl";
import { buttonStyles, LensPreview } from "@/components/ui";
import { Link } from "@/i18n/navigation";

export function LensStory() {
  const t = useTranslations("Home.lens");
  const tp = useTranslations("Product.customize");
  const points = [t("point1"), t("point2"), t("point3")];

  return (
    <section className="border-y border-gold/25 bg-charcoal" aria-labelledby="lens-title">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-24 md:grid-cols-2">
        <div className="flex items-center justify-center border border-gold/20 bg-ink p-10">
          <LensPreview text={t("sample")} alt={tp("previewAlt")} className="max-w-md" />
        </div>
        <div>
          <p className="mb-4 text-sm tracking-[0.3em] text-gold">{t("eyebrow")}</p>
          <h2 id="lens-title" className="mb-5 text-3xl sm:text-4xl">
            {t("title")}
          </h2>
          <p className="mb-6 text-cream/75">{t("text")}</p>
          <ul className="mb-8 space-y-3">
            {points.map((point) => (
              <li key={point} className="flex items-start gap-3 text-cream/90">
                <span
                  aria-hidden="true"
                  className="mt-3 size-1.5 shrink-0 rotate-45 bg-gold"
                />
                {point}
              </li>
            ))}
          </ul>
          <Link
            href="/product/lens-photo-bracelet"
            className={buttonStyles("primary", "lg")}
          >
            {t("cta")}
          </Link>
        </div>
      </div>
    </section>
  );
}
