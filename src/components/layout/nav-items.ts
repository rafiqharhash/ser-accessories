import type { NavKey } from "./nav";

export const navItems: { key: NavKey; href: string }[] = [
  { key: "home", href: "/" },
  // Placeholders until the catalog exists (Phase 2+).
  { key: "rings", href: "#" },
  { key: "bracelets", href: "#" },
  { key: "custom", href: "#" },
];
