import { Cairo, Cinzel, El_Messiri, Inter } from "next/font/google";

export const cinzel = Cinzel({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--nf-cinzel",
  display: "swap",
});

export const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--nf-inter",
  display: "swap",
});

export const elMessiri = El_Messiri({
  subsets: ["arabic", "latin"],
  weight: ["600", "700"],
  variable: "--nf-el-messiri",
  display: "swap",
});

export const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["500", "600", "700"],
  variable: "--nf-cairo",
  display: "swap",
});

/** All font CSS-variable classes, applied on <html>. */
export const fontVariables = [
  cinzel.variable,
  inter.variable,
  elMessiri.variable,
  cairo.variable,
].join(" ");
