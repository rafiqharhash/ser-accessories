import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

/**
 * Layer boundaries (see ARCHITECTURE.md):
 *   app/       routes and composition only; may import every layer
 *   features/  UI per feature; receives data as props, never touches the server layer at runtime
 *   components UI primitives shared by features
 *   client/    browser-only helpers (cart store, uploads)
 *   shared/    pure code safe on both sides (types, zod schemas, formatting)
 *   server/    database, auth, email, storage, business services
 * Type-only imports from the server layer are allowed because they are erased at build time.
 */
const noServerAtRuntime = {
  "@typescript-eslint/no-restricted-imports": [
    "error",
    {
      patterns: [
        {
          group: ["@/server/*", "@/server/**", "mongoose", "nodemailer", "bcryptjs"],
          allowTypeImports: true,
          message:
            "UI, client and shared code must not import the server layer at runtime. Load data in a route (src/app) and pass it in as props.",
        },
      ],
    },
  ],
};

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    files: [
      "src/features/**/*.{ts,tsx}",
      "src/components/**/*.{ts,tsx}",
      "src/client/**/*.{ts,tsx}",
      "src/shared/**/*.{ts,tsx}",
    ],
    rules: noServerAtRuntime,
  },
  {
    files: ["src/shared/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/features/*",
                "@/components/*",
                "@/client/*",
                "react-dom",
                "next/*",
              ],
              message:
                "shared/ must stay framework free so both the server and the browser can use it.",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
