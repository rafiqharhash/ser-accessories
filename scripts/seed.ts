import { config as loadEnv } from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "../src/lib/db";
import { mockProducts } from "../src/lib/mock/products";
import {
  AdminUserModel,
  ProductModel,
  SettingsModel,
  ShippingZoneModel,
  type ProductVariantGroupDoc,
} from "../src/models";
import type { ColorKey, LocalizedText, MaterialKey } from "../src/types/product";

// Load `.env.local` first (Next.js convention), then `.env` without overriding.
loadEnv({ path: ".env.local", override: false });
loadEnv({ path: ".env", override: false });

const MATERIAL_LABELS: Record<MaterialKey, LocalizedText> = {
  goldPlated: { ar: "مطلي بالذهب", en: "Gold plated" },
  silver: { ar: "فضي", en: "Silver" },
  roseGold: { ar: "روز جولد", en: "Rose gold" },
  steel: { ar: "ستانلس ستيل", en: "Stainless steel" },
};

const COLOR_LABELS: Record<ColorKey, LocalizedText> = {
  black: { ar: "أسود", en: "Black" },
  brown: { ar: "بني", en: "Brown" },
  tan: { ar: "بيج", en: "Tan" },
  white: { ar: "أبيض", en: "White" },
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
  product: (typeof mockProducts)[number],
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

async function seed(): Promise<void> {
  const adminEmail = process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_SEED_PASSWORD;
  const isProduction = process.env.NODE_ENV === "production";

  if (isProduction) {
    if (
      !adminPassword ||
      adminPassword.length < 12 ||
      adminPassword === "change-this-strong-password"
    ) {
      console.error(
        "Refusing to seed in production: ADMIN_SEED_PASSWORD must be set explicitly and be at least 12 characters (non-placeholder).",
      );
      process.exit(1);
    }
  }

  if (!adminEmail || !adminPassword || adminPassword.length < 8) {
    console.error(
      "Missing or invalid ADMIN_SEED_EMAIL / ADMIN_SEED_PASSWORD (password must be at least 8 characters).",
    );
    process.exit(1);
  }

  await connectDB();

  let productsInserted = 0;
  let productsExisting = 0;
  for (const [index, product] of mockProducts.entries()) {
    const result = await ProductModel.updateOne(
      { slug: product.slug },
      {
        $setOnInsert: {
          slug: product.slug,
          category: product.category,
          name: product.name,
          description: product.description,
          price: product.price,
          ...(product.compareAtPrice !== undefined
            ? { compareAtPrice: product.compareAtPrice }
            : {}),
          images: product.images,
          variants: buildVariantGroups(product),
          stock: product.stock,
          isCustomizable: product.isCustomizable,
          customization: product.customization,
          active: true,
          featured: Boolean(product.isFeatured),
          sortOrder: index + 1,
        },
      },
      { upsert: true },
    );
    if (result.upsertedCount > 0) productsInserted += 1;
    else productsExisting += 1;
  }

  let zonesInserted = 0;
  let zonesExisting = 0;
  for (const zone of EGYPT_GOVERNORATES) {
    const result = await ShippingZoneModel.updateOne(
      { "governorate.en": zone.governorate.en },
      {
        $setOnInsert: {
          governorate: zone.governorate,
          fee: zone.fee,
          active: true,
        },
      },
      { upsert: true },
    );
    if (result.upsertedCount > 0) zonesInserted += 1;
    else zonesExisting += 1;
  }

  const settingsResult = await SettingsModel.updateOne(
    { singletonKey: "default" },
    {
      $setOnInsert: {
        singletonKey: "default",
        instapayHandle: "ser.accessories@instapay",
        vodafoneCashNumber: "01000000000",
        whatsappNumber: "201000000000",
        contactEmail: "hello@ser-accessories.com",
        freeShippingThreshold: 2500,
      },
    },
    { upsert: true },
  );

  const passwordHash = await bcrypt.hash(adminPassword, 12);
  const adminResult = await AdminUserModel.updateOne(
    { email: adminEmail },
    {
      $setOnInsert: {
        email: adminEmail,
        passwordHash,
        name: "Ser Owner",
        role: "owner",
        active: true,
        mustChangePassword: true,
      },
    },
    { upsert: true },
  );

  console.log("Seed complete:");
  console.log(
    `- Products: ${productsInserted} inserted, ${productsExisting} already existed`,
  );
  console.log(
    `- ShippingZones: ${zonesInserted} inserted, ${zonesExisting} already existed`,
  );
  console.log(
    `- Settings: ${settingsResult.upsertedCount > 0 ? "1 inserted" : "already existed"}`,
  );
  console.log(
    `- AdminUser (${adminEmail}): ${adminResult.upsertedCount > 0 ? "1 inserted" : "already existed"}`,
  );
}

seed()
  .catch((error) => {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Seed failed:", message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
