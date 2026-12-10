// Generates local SVG placeholder product images into public/products.
// Run: node scripts/generate-placeholders.mjs
import { mkdirSync, writeFileSync } from "node:fs";

const OUT = new URL("../public/products/", import.meta.url);
mkdirSync(OUT, { recursive: true });

const products = [
  ["aurora-signet-ring", "ring", "#C9A24B"],
  ["eclipse-band-ring", "ring", "#E5C77A"],
  ["halo-solitaire-ring", "ring", "#D8B4A0"],
  ["twist-stack-ring", "ring", "#C9A24B"],
  ["noor-crest-ring", "ring", "#B8B8B8"],
  ["vine-wrap-ring", "ring", "#9A7B2F"],
  ["lens-photo-bracelet", "bracelet", "#C9A24B"],
  ["lens-script-bracelet", "bracelet", "#E5C77A"],
  ["classic-chain-bracelet", "bracelet", "#C9A24B"],
  ["pearl-bead-bracelet", "bracelet", "#F5EFE0"],
  ["cuff-bangle-bracelet", "bracelet", "#9A7B2F"],
  ["lens-duo-bracelet", "bracelet", "#D8B4A0"],
];

function ring(color, variant) {
  const r = variant === 1 ? 190 : 170;
  return `
  <ellipse cx="400" cy="470" rx="${r}" ry="${r * 0.92}" fill="none" stroke="url(#metal)" stroke-width="46"/>
  <ellipse cx="400" cy="470" rx="${r - 30}" ry="${(r - 30) * 0.92}" fill="none" stroke="#0A0A0A" stroke-opacity=".35" stroke-width="3"/>
  <polygon points="400,170 450,232 400,296 350,232" fill="${color}" stroke="#F5EFE0" stroke-opacity=".7" stroke-width="2"/>
  <polygon points="400,170 425,201 400,232 375,201" fill="#F5EFE0" fill-opacity=".45"/>`;
}

function bracelet(color, variant) {
  const beads = Array.from({ length: 22 }, (_, i) => {
    const a = (i / 22) * Math.PI * 2;
    const x = 400 + Math.cos(a) * 210;
    const y = 460 + Math.sin(a) * 210;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${variant === 1 ? 17 : 13}" fill="url(#metal)" stroke="#0A0A0A" stroke-opacity=".3"/>`;
  }).join("");
  return `
  <circle cx="400" cy="460" r="210" fill="none" stroke="${color}" stroke-opacity=".35" stroke-width="2"/>
  ${beads}
  <circle cx="400" cy="250" r="46" fill="#0A0A0A" stroke="#E5C77A" stroke-width="6"/>
  <circle cx="400" cy="250" r="32" fill="${color}" fill-opacity=".25"/>`;
}

for (const [slug, kind, color] of products) {
  for (const variant of [1, 2]) {
    const angle = variant === 1 ? 135 : 35;
    const body = kind === "ring" ? ring(color, variant) : bracelet(color, variant);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
  <defs>
    <linearGradient id="bg" gradientTransform="rotate(${angle})">
      <stop offset="0" stop-color="#1c1810"/><stop offset="1" stop-color="#0A0A0A"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="${variant === 1 ? 55 : 40}%" r="55%">
      <stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#E5C77A"/><stop offset=".5" stop-color="${color}"/><stop offset="1" stop-color="#9A7B2F"/>
    </linearGradient>
  </defs>
  <rect width="800" height="800" fill="url(#bg)"/>
  <rect width="800" height="800" fill="url(#glow)"/>
  <rect x="20" y="20" width="760" height="760" fill="none" stroke="#C9A24B" stroke-opacity=".35"/>
  ${body}
</svg>
`;
    writeFileSync(new URL(`${slug}-${variant}.svg`, OUT), svg);
  }
}
console.log("Generated", products.length * 2, "images");
