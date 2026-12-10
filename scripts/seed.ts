import { config as loadEnv } from "dotenv";
import bcrypt from "bcryptjs";
import { getDb } from "@/server/db/connection";
import { newId } from "@/server/db/ids";
import { sampleProducts } from "./data/products";
import { SETTINGS_ID, type ProductVariantGroupDoc } from "@/server/db/models";
import {
  PRODUCT_CATEGORIES,
  type ColorKey,
  type LocalizedText,
  type MaterialKey,
} from "@/shared/types/product";

// Load `.env.local` first (Next.js convention), then `.env` without overriding.
loadEnv({ path: ".env.local", override: false });
loadEnv({ path: ".env", override: false });

const MATERIAL_LABELS: Record<MaterialKey, LocalizedText> = {
  fullGrain: { ar: "جلد طبيعي كامل", en: "Full grain" },
  vegTan: { ar: "مدبوغ نباتيًا", en: "Vegetable tanned" },
  pebbled: { ar: "محبب", en: "Pebbled" },
  suede: { ar: "سويدي", en: "Suede" },
};

const COLOR_LABELS: Record<ColorKey, LocalizedText> = {
  tan: { ar: "بيج", en: "Tan" },
  cognac: { ar: "كونياك", en: "Cognac" },
  espresso: { ar: "إسبريسو", en: "Espresso" },
  black: { ar: "أسود", en: "Black" },
  burgundy: { ar: "عنابي", en: "Burgundy" },
};

const EGYPT_GOVERNORATES: Array<{ governorate: LocalizedText; fee: number }> = [
  { governorate: { ar: "القاهرة", en: "Cairo" }, fee: 60 },
  { governorate: { ar: "الجيزة", en: "Giza" }, fee: 60 },
  { governorate: { ar: "القليوبية", en: "Qalyubia" }, fee: 65 },
  { governorate: { ar: "الإسكندرية", en: "Alexandria" }, fee: 70 },
  { governorate: { ar: "البحيرة", en: "Beheira" }, fee: 75 },
  { governorate: { ar: "الدقهلية", en: "Dakahlia" }, fee: 75 },
  { governorate: { ar: "دمياط", en: "Damietta" }, fee: 75 },
  { governorate: { ar: "الغربية", en: "Gharbia" }, fee: 75 },
  { governorate: { ar: "كفر الشيخ", en: "Kafr El Sheikh" }, fee: 75 },
  { governorate: { ar: "المنوفية", en: "Monufia" }, fee: 75 },
  { governorate: { ar: "الشرقية", en: "Sharqia" }, fee: 75 },
  { governorate: { ar: "بورسعيد", en: "Port Said" }, fee: 80 },
  { governorate: { ar: "الإسماعيلية", en: "Ismailia" }, fee: 80 },
  { governorate: { ar: "السويس", en: "Suez" }, fee: 80 },
  { governorate: { ar: "الفيوم", en: "Faiyum" }, fee: 85 },
  { governorate: { ar: "بني سويف", en: "Beni Suef" }, fee: 85 },
  { governorate: { ar: "المنيا", en: "Minya" }, fee: 90 },
  { governorate: { ar: "أسيوط", en: "Assiut" }, fee: 95 },
  { governorate: { ar: "سوهاج", en: "Sohag" }, fee: 95 },
  { governorate: { ar: "قنا", en: "Qena" }, fee: 95 },
  { governorate: { ar: "الأقصر", en: "Luxor" }, fee: 100 },
  { governorate: { ar: "أسوان", en: "Aswan" }, fee: 105 },
  { governorate: { ar: "البحر الأحمر", en: "Red Sea" }, fee: 105 },
  { governorate: { ar: "مطروح", en: "Matrouh" }, fee: 105 },
  { governorate: { ar: "الوادي الجديد", en: "New Valley" }, fee: 110 },
  { governorate: { ar: "شمال سيناء", en: "North Sinai" }, fee: 110 },
  { governorate: { ar: "جنوب سيناء", en: "South Sinai" }, fee: 110 },
];

function buildVariantGroups(
  product: (typeof sampleProducts)[number],
): ProductVariantGroupDoc[] {
  const groups: ProductVariantGroupDoc[] = [];

  if (product.variants.sizes.length > 0) {
    groups.push({
      type: "size",
      values: product.variants.sizes.map((size) => ({
        key: size,
        label: { ar: size, en: size },
      })),
    });
  }

  if (product.variants.materials.length > 0) {
    groups.push({
      type: "material",
      values: product.variants.materials.map((material) => ({
        key: material,
        label: MATERIAL_LABELS[material],
      })),
    });
  }

  if (product.variants.colors.length > 0) {
    groups.push({
      type: "color",
      values: product.variants.colors.map((color) => ({
        key: color,
        label: COLOR_LABELS[color],
      })),
    });
  }

  return groups;
}

/** The first admin. Defaults to admin / 123 as requested; the password must be changed at first sign in. */
const ADMIN_USERNAME = (process.env.ADMIN_SEED_USERNAME ?? "admin").trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_SEED_PASSWORD ?? "123";

async function seed(): Promise<void> {
  if (!/^[a-z0-9._-]{3,32}$/.test(ADMIN_USERNAME)) {
    console.error(
      "ADMIN_SEED_USERNAME must be 3 to 32 letters, digits, dots, dashes or underscores.",
    );
    process.exit(1);
  }
  if (process.env.NODE_ENV === "production" && ADMIN_PASSWORD.length < 12) {
    console.warn(
      "WARNING: seeding a production database with a short admin password. " +
        "Sign in right away: the account is locked to the password page until the password is changed.",
    );
  }

  const db = getDb();

  // Every step only inserts what is missing, so the seed can run again safely.
  let productsInserted = 0;
  let productsExisting = 0;
  for (const [index, product] of sampleProducts.entries()) {
    const exists = await db.product.findUnique({
      where: { slug: product.slug },
      select: { id: true },
    });
    if (exists) {
      productsExisting += 1;
      continue;
    }
    await db.product.create({
      data: {
        id: newId(),
        slug: product.slug,
        category: product.category,
        nameAr: product.name.ar,
        nameEn: product.name.en,
        descriptionAr: product.description.ar,
        descriptionEn: product.description.en,
        price: product.price,
        compareAtPrice: product.compareAtPrice ?? null,
        images: product.images,
        variants: buildVariantGroups(product) as unknown as object[],
        stock: product.stock,
        isCustomizable: product.isCustomizable,
        allowText: product.customization.allowText,
        allowPhoto: product.customization.allowPhoto,
        maxChars: product.customization.maxChars,
        active: true,
        featured: Boolean(product.isFeatured),
        sortOrder: index + 1,
      },
    });
    productsInserted += 1;
  }

  let zonesInserted = 0;
  let zonesExisting = 0;
  for (const zone of EGYPT_GOVERNORATES) {
    const exists = await db.shippingZone.findUnique({
      where: { governorateEn: zone.governorate.en },
      select: { id: true },
    });
    if (exists) {
      zonesExisting += 1;
      continue;
    }
    await db.shippingZone.create({
      data: {
        id: newId(),
        governorateAr: zone.governorate.ar,
        governorateEn: zone.governorate.en,
        fee: zone.fee,
        active: true,
      },
    });
    zonesInserted += 1;
  }

  const settingsExists = await db.settings.findUnique({
    where: { id: SETTINGS_ID },
    select: { id: true },
  });
  if (!settingsExists) {
    await db.settings.create({
      data: {
        id: SETTINGS_ID,
        instapayHandle: "ser.accessories@instapay",
        vodafoneCashNumber: "01000000000",
        whatsappNumber: "201000000000",
        contactEmail: "hello@ser-accessories.com",
        freeShippingThreshold: 2500,
      },
    });
  }

  // Products in a category the store no longer sells are hidden (kept for order history).
  const retired = await db.product.updateMany({
    where: { category: { notIn: [...PRODUCT_CATEGORIES] }, active: true },
    data: { active: false },
  });

  const adminExists = await db.adminUser.findUnique({
    where: { username: ADMIN_USERNAME },
    select: { id: true },
  });
  if (!adminExists) {
    await db.adminUser.create({
      data: {
        id: newId(),
        username: ADMIN_USERNAME,
        passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12),
        name: "Store admin",
        role: "owner",
        active: true,
        mustChangePassword: true,
      },
    });
  }

  console.log("Seed complete:");
  console.log(
    `- Products: ${productsInserted} inserted, ${productsExisting} already existed`,
  );
  console.log(
    `- ShippingZones: ${zonesInserted} inserted, ${zonesExisting} already existed`,
  );
  console.log(`- Settings: ${settingsExists ? "already existed" : "1 inserted"}`);
  console.log(`- Old catalog products hidden: ${retired.count}`);
  console.log(
    `- Admin "${ADMIN_USERNAME}": ${adminExists ? "already existed" : "created (must change password at first sign in)"}`,
  );
}

seed()
  .catch((error) => {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Seed failed:", message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getDb().$disconnect();
  });
