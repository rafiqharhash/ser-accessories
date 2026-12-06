import { getPublicSettings } from "@/lib/data/settings";
import { localize } from "@/lib/format";

export async function AnnouncementBar({ locale }: { locale: string }) {
  let message = "";

  try {
    const settings = await getPublicSettings();
    message = settings?.announcementBar
      ? localize(settings.announcementBar, locale).trim()
      : "";
  } catch {
    // Allow static layout builds (e.g. /design-system, /track) when DB is unreachable.
    return null;
  }

  if (!message) return null;

  return (
    <div className="border-b border-gold/30 bg-charcoal px-4 py-2 text-center text-xs tracking-wide text-gold-light sm:text-sm">
      {message}
    </div>
  );
}
