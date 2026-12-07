import { z } from "zod";

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    MONGODB_URI: z.string().trim().min(1, "MONGODB_URI is required."),
    AUTH_SECRET: z.string().trim().min(16, "AUTH_SECRET must be at least 16 characters."),
    ORDER_TOKEN_SECRET: z
      .string()
      .trim()
      .min(16, "ORDER_TOKEN_SECRET must be at least 16 characters."),
    AWS_REGION: z.string().trim().min(1, "AWS_REGION is required."),
    S3_BUCKET: z.string().trim().min(1, "S3_BUCKET is required."),
    // Local development only — omit in production so the AWS SDK uses the IAM role.
    AWS_ACCESS_KEY_ID: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === "" ? undefined : v)),
    AWS_SECRET_ACCESS_KEY: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === "" ? undefined : v)),
    NEXT_PUBLIC_SITE_URL: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === "" ? undefined : v))
      .refine((v) => !v || isValidHttpUrl(v), {
        message: "NEXT_PUBLIC_SITE_URL must be a valid http(s) URL.",
      }),
    CRON_SECRET: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v === "" ? undefined : v)),
    TRUSTED_PROXY_HOPS: z
      .string()
      .trim()
      .optional()
      .transform((v) => (!v ? 1 : Number(v)))
      .pipe(z.number().int().min(1).max(10)),
    ALLOW_TEST_DATA_RESET: z.enum(["true", "false", ""]).optional(),
    ALLOW_DIAGNOSTICS: z.enum(["true", "false", ""]).optional(),
    ALLOW_PROD_DIAGNOSTICS: z.enum(["true", "false", ""]).optional(),
  })
  .superRefine((data, ctx) => {
    const isProd = data.NODE_ENV === "production";

    if (isProd) {
      if (data.AUTH_SECRET.length < 32) {
        ctx.addIssue({
          code: "custom",
          path: ["AUTH_SECRET"],
          message: "AUTH_SECRET must be at least 32 characters in production.",
        });
      }

      if (data.ORDER_TOKEN_SECRET.length < 32) {
        ctx.addIssue({
          code: "custom",
          path: ["ORDER_TOKEN_SECRET"],
          message: "ORDER_TOKEN_SECRET must be at least 32 characters in production.",
        });
      }

      if (!data.CRON_SECRET || data.CRON_SECRET.length < 32) {
        ctx.addIssue({
          code: "custom",
          path: ["CRON_SECRET"],
          message: "CRON_SECRET must be at least 32 characters in production.",
        });
      }

      if (!data.NEXT_PUBLIC_SITE_URL) {
        ctx.addIssue({
          code: "custom",
          path: ["NEXT_PUBLIC_SITE_URL"],
          message: "NEXT_PUBLIC_SITE_URL is required in production.",
        });
      }

      if (data.ALLOW_TEST_DATA_RESET === "true") {
        ctx.addIssue({
          code: "custom",
          path: ["ALLOW_TEST_DATA_RESET"],
          message: "ALLOW_TEST_DATA_RESET must be false or unset in production.",
        });
      }

      if (data.ALLOW_DIAGNOSTICS === "true" && data.ALLOW_PROD_DIAGNOSTICS !== "true") {
        ctx.addIssue({
          code: "custom",
          path: ["ALLOW_DIAGNOSTICS"],
          message:
            "ALLOW_DIAGNOSTICS cannot be true in production unless ALLOW_PROD_DIAGNOSTICS=true is also set explicitly.",
        });
      }
    } else if (data.CRON_SECRET && data.CRON_SECRET.length < 16) {
      ctx.addIssue({
        code: "custom",
        path: ["CRON_SECRET"],
        message: "CRON_SECRET must be at least 16 characters when configured.",
      });
    }
  });

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export type ValidatedEnv = z.infer<typeof envSchema>;

const globalForEnv = globalThis as typeof globalThis & {
  _validatedEnv?: ValidatedEnv;
};

export function isBuildPhase(): boolean {
  return process.env.NEXT_PHASE === "phase-production-build";
}

export function validateEnv(): ValidatedEnv {
  if (globalForEnv._validatedEnv) {
    return globalForEnv._validatedEnv;
  }

  const parsed = envSchema.safeParse({
    NODE_ENV: process.env.NODE_ENV,
    MONGODB_URI: process.env.MONGODB_URI,
    AUTH_SECRET: process.env.AUTH_SECRET,
    ORDER_TOKEN_SECRET: process.env.ORDER_TOKEN_SECRET,
    AWS_REGION: process.env.AWS_REGION,
    S3_BUCKET: process.env.S3_BUCKET,
    AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    CRON_SECRET: process.env.CRON_SECRET,
    TRUSTED_PROXY_HOPS: process.env.TRUSTED_PROXY_HOPS,
    ALLOW_TEST_DATA_RESET: process.env.ALLOW_TEST_DATA_RESET,
    ALLOW_DIAGNOSTICS: process.env.ALLOW_DIAGNOSTICS,
    ALLOW_PROD_DIAGNOSTICS: process.env.ALLOW_PROD_DIAGNOSTICS,
  });

  if (!parsed.success) {
    const lines = parsed.error.issues.map((issue) => {
      const name = issue.path.length > 0 ? issue.path.join(".") : "ENV";
      return `- ${name}: ${issue.message}`;
    });
    throw new Error(`Invalid environment configuration:\n${lines.join("\n")}`);
  }

  globalForEnv._validatedEnv = parsed.data;
  return parsed.data;
}

export function getEnv(): ValidatedEnv {
  return validateEnv();
}

export function getMongoUri(): string {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw new Error("MONGODB_URI is not configured.");
  }
  return uri;
}

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  const minLen = process.env.NODE_ENV === "production" && !isBuildPhase() ? 32 : 16;
  if (!secret || secret.length < minLen) {
    throw new Error(`AUTH_SECRET is not configured (minimum ${minLen} characters).`);
  }
  return secret;
}

export function getOrderTokenSecret(): string {
  const secret = process.env.ORDER_TOKEN_SECRET?.trim();
  const minLen = process.env.NODE_ENV === "production" && !isBuildPhase() ? 32 : 16;
  if (!secret || secret.length < minLen) {
    throw new Error(
      `ORDER_TOKEN_SECRET is not configured (minimum ${minLen} characters).`,
    );
  }
  return secret;
}

export function getS3Env(): {
  region: string;
  bucket: string;
  accessKeyId?: string;
  secretAccessKey?: string;
} {
  const region = process.env.AWS_REGION?.trim();
  const bucket = process.env.S3_BUCKET?.trim();
  if (!region || !bucket) {
    throw new Error("AWS_REGION and S3_BUCKET must be configured.");
  }

  const accessKeyId = process.env.AWS_ACCESS_KEY_ID?.trim() || undefined;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY?.trim() || undefined;

  return {
    region,
    bucket,
    ...(accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : {}),
  };
}

export function getCronSecret(): string | undefined {
  const secret = process.env.CRON_SECRET?.trim();
  const minLen = process.env.NODE_ENV === "production" ? 32 : 16;
  if (!secret || secret.length < minLen) {
    return undefined;
  }
  return secret;
}

export function getSiteUrlString(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw && isValidHttpUrl(raw)) {
    return raw.replace(/\/+$/, "");
  }
  return "http://localhost:3000";
}

export function getTrustedProxyHops(): number {
  const raw = process.env.TRUSTED_PROXY_HOPS?.trim();
  if (!raw) return 1;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) return 1;
  return Math.min(10, parsed);
}

export function isDiagnosticsEnabled(): boolean {
  if (process.env.ALLOW_DIAGNOSTICS !== "true") {
    return false;
  }
  if (process.env.NODE_ENV === "production") {
    return process.env.ALLOW_PROD_DIAGNOSTICS === "true";
  }
  return true;
}
