import localFont from "next/font/local";

/*
 * Fonts are self-hosted (files in ./fonts, SIL Open Font License) so builds never
 * depend on reaching Google Fonts.
 *   English: Cormorant Garamond (headings) + Manrope (body)
 *   Arabic:  Amiri (headings) + IBM Plex Sans Arabic (body)
 */

export const cormorant = localFont({
  src: [
    { path: "./fonts/cormorant-garamond-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/cormorant-garamond-latin-600-normal.woff2", weight: "600" },
  ],
  variable: "--nf-cormorant",
  display: "swap",
  fallback: ["Georgia", "serif"],
});

export const manrope = localFont({
  src: [
    { path: "./fonts/manrope-latin-400-normal.woff2", weight: "400" },
    { path: "./fonts/manrope-latin-500-normal.woff2", weight: "500" },
    { path: "./fonts/manrope-latin-600-normal.woff2", weight: "600" },
  ],
  variable: "--nf-manrope",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});

export const amiri = localFont({
  src: [
    { path: "./fonts/amiri-arabic-400-normal.woff2", weight: "400" },
    { path: "./fonts/amiri-arabic-700-normal.woff2", weight: "700" },
  ],
  variable: "--nf-amiri",
  display: "swap",
  fallback: ["serif"],
});

export const plexArabic = localFont({
  src: [
    { path: "./fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2", weight: "400" },
    { path: "./fonts/ibm-plex-sans-arabic-arabic-500-normal.woff2", weight: "500" },
    { path: "./fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2", weight: "600" },
  ],
  variable: "--nf-plex-arabic",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});

/** All font CSS-variable classes, applied on <html>. */
export const fontVariables = [
  cormorant.variable,
  manrope.variable,
  amiri.variable,
  plexArabic.variable,
].join(" ");
