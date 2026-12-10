export const CACHE_TAGS = {
  products: "products",
  product: (slug: string) => `product:${slug}`,
  shippingZones: "shipping-zones",
  settings: "settings",
  banners: "banners",
} as const;
