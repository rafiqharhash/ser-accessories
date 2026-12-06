import {
  Cinzel,
  Cormorant_Garamond,
  Noto_Naskh_Arabic,
  Reem_Kufi,
} from "next/font/google";

export const cinzel = Cinzel({
  subsets: ["latin"],
  variable: "--nf-cinzel",
  display: "swap",
});

export const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--nf-cormorant",
  display: "swap",
});

export const reemKufi = Reem_Kufi({
  subsets: ["arabic", "latin"],
  variable: "--nf-reem-kufi",
  display: "swap",
});

export const notoNaskh = Noto_Naskh_Arabic({
  subsets: ["arabic", "latin"],
  variable: "--nf-noto-naskh",
  display: "swap",
});

/** All font CSS-variable classes, applied on <html>. */
export const fontVariables = [
  cinzel.variable,
  cormorant.variable,
  reemKufi.variable,
  notoNaskh.variable,
].join(" ");
