import { getPublicSettings } from "@/lib/data/settings";
import { FloatingWhatsApp } from "./FloatingWhatsApp";

export async function StoreWhatsAppButton() {
  let whatsappNumber = "";

  try {
    const settings = await getPublicSettings();
    whatsappNumber = settings?.whatsappNumber?.trim() ?? "";
  } catch {
    return null;
  }

  if (!whatsappNumber) return null;

  return <FloatingWhatsApp whatsappNumber={whatsappNumber} />;
}
