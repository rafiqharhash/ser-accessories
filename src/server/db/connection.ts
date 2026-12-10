import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";
import { getDatabaseUrl } from "@/server/config/env";

/** The client handed to `getDb().$transaction(async (tx) => …)`. */
export type Tx = Prisma.TransactionClient;

// Pool settings for serverless SSR: a small pool per instance, short idle time.
// Values already present in DATABASE_URL win.
const POOL_DEFAULTS: Record<string, string> = {
  connectionLimit: "5",
  connectTimeout: "10000",
  acquireTimeout: "10000",
  idleTimeout: "30",
};

function buildConnectionString(raw: string): string {
  try {
    const url = new URL(raw);
    for (const [key, value] of Object.entries(POOL_DEFAULTS)) {
      if (!url.searchParams.has(key)) url.searchParams.set(key, value);
    }
    return url.toString();
  } catch {
    return raw;
  }
}

function createClient(): PrismaClient {
  const adapter = new PrismaMariaDb(buildConnectionString(getDatabaseUrl()));
  return new PrismaClient({ adapter });
}

// Keep one client on `globalThis` so Next.js hot reloads and warm serverless
// invocations reuse the same connection pool.
const globalForPrisma = globalThis as typeof globalThis & { _prisma?: PrismaClient };

/**
 * The shared Prisma client. Created on first use, so importing this module never needs
 * DATABASE_URL (for example during `next build`).
 */
export function getDb(): PrismaClient {
  globalForPrisma._prisma ??= createClient();
  return globalForPrisma._prisma;
}

/** Interactive transactions get more room than Prisma's 5 s default (checkout does several writes). */
export const TX_OPTIONS = { maxWait: 10_000, timeout: 20_000 } as const;
