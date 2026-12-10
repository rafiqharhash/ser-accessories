import { config as loadEnv } from "dotenv";
import { defineConfig } from "prisma/config";

// Same order as Next.js: `.env.local` first, then `.env`, never overriding real env vars.
loadEnv({ path: ".env.local", override: false, quiet: true });
loadEnv({ path: ".env", override: false, quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // `prisma generate` does not need a database, so a placeholder keeps CI builds working.
    url:
      process.env.DATABASE_URL ?? "mysql://user:password@localhost:3306/ser-accessories",
  },
});
