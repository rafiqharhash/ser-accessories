import { config as loadEnv } from "dotenv";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDB } from "@/server/db/connection";
import { sampleProducts } from "./data/products";
import {
  AdminUserModel,
  AuthTokenModel,
  CustomerModel,
  ProductModel,
  SettingsModel,
  ShippingZoneModel,
  type ProductVariantGroupDoc,
} from "@/server/db/models";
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

  await connectDB();

  let productsInserted = 0;
  let productsExisting = 0;
  for (const [index, product] of sampleProducts.entries()) {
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

  // Products from the previous jewelry catalog are hidden (kept for order history).
  const retired = await ProductModel.updateMany(
    { category: { $nin: [...PRODUCT_CATEGORIES] }, active: true },
    { $set: { active: false } },
    { runValidators: false },
  );

  // Admins created before usernames existed get one from their email address.
  const legacyAdmins = await AdminUserModel.find({ username: { $exists: false } })
    .select({ email: 1 })
    .lean<Array<{ _id: mongoose.Types.ObjectId; email?: string }>>()
    .exec();
  for (const legacy of legacyAdmins) {
    const base =
      (legacy.email?.split("@")[0] ?? "admin")
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, "") || "admin";
    let candidate = base;
    for (let n = 2; await AdminUserModel.exists({ username: candidate }).exec(); n += 1) {
      candidate = `${base}${n}`;
    }
    await AdminUserModel.updateOne(
      { _id: legacy._id },
      { $set: { username: candidate } },
    ).exec();
    console.log(
      `- Admin ${legacy.email ?? legacy._id.toString()} can now sign in as "${candidate}"`,
    );
  }

  // Rebuild the account indexes to match the models (replaces the old non-partial unique
  // email index on admins, adds the username, customer and one-time token TTL indexes).
  await AdminUserModel.syncIndexes();
  await CustomerModel.syncIndexes();
  await AuthTokenModel.syncIndexes();

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  const adminResult = await AdminUserModel.updateOne(
    { username: ADMIN_USERNAME },
    {
      $setOnInsert: {
        username: ADMIN_USERNAME,
        passwordHash,
        name: "Store admin",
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
  console.log(`- Old catalog products hidden: ${retired.modifiedCount}`);
  console.log(
    `- Admin "${ADMIN_USERNAME}": ${adminResult.upsertedCount > 0 ? "created (must change password at first sign in)" : "already existed"}`,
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
