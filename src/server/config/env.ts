import { z } from "zod";

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const optionalTrimmedString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === "" ? undefined : v));

const rawEnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: optionalTrimmedString,
  AUTH_SECRET: optionalTrimmedString,
  ORDER_TOKEN_SECRET: optionalTrimmedString,
  S3_REGION: optionalTrimmedString,
  // Local-dev fallback ONLY when S3_REGION is absent; Amplify forbids `AWS*` env vars.
  AWS_REGION: optionalTrimmedString,
  S3_BUCKET: optionalTrimmedString,
  // S3 access keys for hosts without an IAM role (Vercel). Vercel reserves `AWS_*` names.
  S3_ACCESS_KEY_ID: optionalTrimmedString,
  S3_SECRET_ACCESS_KEY: optionalTrimmedString,
  // Local development only fallback for the keys above.
  AWS_ACCESS_KEY_ID: optionalTrimmedString,
  AWS_SECRET_ACCESS_KEY: optionalTrimmedString,
  NEXT_PUBLIC_SITE_URL: optionalTrimmedString,
  CRON_SECRET: optionalTrimmedString,
  TRUSTED_PROXY_HOPS: optionalTrimmedString,
  ALLOW_TEST_DATA_RESET: optionalTrimmedString,
  ALLOW_DIAGNOSTICS: optionalTrimmedString,
  ALLOW_PROD_DIAGNOSTICS: optionalTrimmedString,
  // Outgoing email (verification and password reset) over SMTP.
  SMTP_HOST: optionalTrimmedString,
  SMTP_PORT: optionalTrimmedString,
  SMTP_SECURE: optionalTrimmedString,
  SMTP_USER: optionalTrimmedString,
  SMTP_PASSWORD: optionalTrimmedString,
  MAIL_FROM: optionalTrimmedString,
});

const envSchema = rawEnvSchema
  .superRefine((data, ctx) => {
    const isProd = data.NODE_ENV === "production";

    if (!data.DATABASE_URL) {
      ctx.addIssue({
        code: "custom",
        path: ["DATABASE_URL"],
        message: "DATABASE_URL (mysql://user:password@host:3306/database) is required.",
      });
    }

    const authMin = isProd ? 32 : 16;
    if (!data.AUTH_SECRET || data.AUTH_SECRET.length < authMin) {
      ctx.addIssue({
        code: "custom",
        path: ["AUTH_SECRET"],
        message: isProd
          ? "AUTH_SECRET is required and must be at least 32 characters in production."
          : "AUTH_SECRET is required and must be at least 16 characters.",
      });
    }

    const tokenMin = isProd ? 32 : 16;
    if (!data.ORDER_TOKEN_SECRET || data.ORDER_TOKEN_SECRET.length < tokenMin) {
      ctx.addIssue({
        code: "custom",
        path: ["ORDER_TOKEN_SECRET"],
        message: isProd
          ? "ORDER_TOKEN_SECRET is required and must be at least 32 characters in production."
          : "ORDER_TOKEN_SECRET is required and must be at least 16 characters.",
      });
    }

    const resolvedS3Region = data.S3_REGION ?? (!isProd ? data.AWS_REGION : undefined);
    if (!resolvedS3Region) {
      ctx.addIssue({
        code: "custom",
        path: ["S3_REGION"],
        message: isProd
          ? "S3_REGION is required in production."
          : "S3_REGION (or AWS_REGION fallback in local dev) is required.",
      });
    }

    if (!data.S3_BUCKET) {
      ctx.addIssue({
        code: "custom",
        path: ["S3_BUCKET"],
        message: "S3_BUCKET is required.",
      });
    }

    if (data.SMTP_PORT && !/^\d{1,5}$/.test(data.SMTP_PORT)) {
      ctx.addIssue({
        code: "custom",
        path: ["SMTP_PORT"],
        message: "SMTP_PORT must be a number.",
      });
    }
    if (data.SMTP_SECURE && data.SMTP_SECURE !== "true" && data.SMTP_SECURE !== "false") {
      ctx.addIssue({
        code: "custom",
        path: ["SMTP_SECURE"],
        message: 'SMTP_SECURE must be "true" or "false" when set.',
      });
    }

    if (Boolean(data.S3_ACCESS_KEY_ID) !== Boolean(data.S3_SECRET_ACCESS_KEY)) {
      ctx.addIssue({
        code: "custom",
        path: ["S3_ACCESS_KEY_ID"],
        message: "Set both S3_ACCESS_KEY_ID and S3_SECRET_ACCESS_KEY, or neither.",
      });
    }

    if (isProd) {
      if (!data.SMTP_HOST || !data.MAIL_FROM) {
        ctx.addIssue({
          code: "custom",
          path: ["SMTP_HOST"],
          message:
            "SMTP_HOST and MAIL_FROM are required in production so customers receive verification emails.",
        });
      }

      if (!data.CRON_SECRET || data.CRON_SECRET.length < 32) {
        ctx.addIssue({
          code: "custom",
          path: ["CRON_SECRET"],
          message:
            "CRON_SECRET is required and must be at least 32 characters in production.",
        });
      }

      if (!data.NEXT_PUBLIC_SITE_URL || !isValidHttpUrl(data.NEXT_PUBLIC_SITE_URL)) {
        ctx.addIssue({
          code: "custom",
          path: ["NEXT_PUBLIC_SITE_URL"],
          message:
            "NEXT_PUBLIC_SITE_URL is required and must be a valid http(s) URL in production.",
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
    } else {
      if (data.CRON_SECRET && data.CRON_SECRET.length < 16) {
        ctx.addIssue({
          code: "custom",
          path: ["CRON_SECRET"],
          message: "CRON_SECRET must be at least 16 characters when configured.",
        });
      }

      if (data.NEXT_PUBLIC_SITE_URL && !isValidHttpUrl(data.NEXT_PUBLIC_SITE_URL)) {
        ctx.addIssue({
          code: "custom",
          path: ["NEXT_PUBLIC_SITE_URL"],
          message: "NEXT_PUBLIC_SITE_URL must be a valid http(s) URL.",
        });
      }
    }

    if (data.TRUSTED_PROXY_HOPS !== undefined) {
      const hops = Number(data.TRUSTED_PROXY_HOPS);
      if (!Number.isInteger(hops) || hops < 1 || hops > 10) {
        ctx.addIssue({
          code: "custom",
          path: ["TRUSTED_PROXY_HOPS"],
          message: "TRUSTED_PROXY_HOPS must be an integer between 1 and 10.",
        });
      }
    }

    for (const flagName of [
      "ALLOW_TEST_DATA_RESET",
      "ALLOW_DIAGNOSTICS",
      "ALLOW_PROD_DIAGNOSTICS",
    ] as const) {
      const val = data[flagName];
      if (val !== undefined && val !== "true" && val !== "false") {
        ctx.addIssue({
          code: "custom",
          path: [flagName],
          message: `${flagName} must be "true" or "false" when set.`,
        });
      }
    }
  })
  .transform((data) => {
    const isProd = data.NODE_ENV === "production";
    const resolvedS3Region = data.S3_REGION ?? (!isProd ? data.AWS_REGION : undefined)!;

    return {
      NODE_ENV: data.NODE_ENV,
      DATABASE_URL: data.DATABASE_URL!,
      AUTH_SECRET: data.AUTH_SECRET!,
      ORDER_TOKEN_SECRET: data.ORDER_TOKEN_SECRET!,
      S3_REGION: resolvedS3Region,
      S3_BUCKET: data.S3_BUCKET!,
      AWS_ACCESS_KEY_ID: !isProd ? data.AWS_ACCESS_KEY_ID : undefined,
      AWS_SECRET_ACCESS_KEY: !isProd ? data.AWS_SECRET_ACCESS_KEY : undefined,
      NEXT_PUBLIC_SITE_URL: data.NEXT_PUBLIC_SITE_URL,
      CRON_SECRET: data.CRON_SECRET,
      TRUSTED_PROXY_HOPS: data.TRUSTED_PROXY_HOPS ? Number(data.TRUSTED_PROXY_HOPS) : 1,
      ALLOW_TEST_DATA_RESET: data.ALLOW_TEST_DATA_RESET,
      ALLOW_DIAGNOSTICS: data.ALLOW_DIAGNOSTICS,
      ALLOW_PROD_DIAGNOSTICS: data.ALLOW_PROD_DIAGNOSTICS,
      SMTP_HOST: data.SMTP_HOST,
      SMTP_PORT: data.SMTP_PORT ? Number(data.SMTP_PORT) : undefined,
      SMTP_SECURE: data.SMTP_SECURE === "true",
      SMTP_USER: data.SMTP_USER,
      SMTP_PASSWORD: data.SMTP_PASSWORD,
      MAIL_FROM: data.MAIL_FROM,
    };
  });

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
    DATABASE_URL: process.env.DATABASE_URL,
    AUTH_SECRET: process.env.AUTH_SECRET,
    ORDER_TOKEN_SECRET: process.env.ORDER_TOKEN_SECRET,
    S3_REGION: process.env.S3_REGION,
    AWS_REGION: process.env.AWS_REGION,
    S3_BUCKET: process.env.S3_BUCKET,
    S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID,
    S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY,
    AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    CRON_SECRET: process.env.CRON_SECRET,
    TRUSTED_PROXY_HOPS: process.env.TRUSTED_PROXY_HOPS,
    ALLOW_TEST_DATA_RESET: process.env.ALLOW_TEST_DATA_RESET,
    ALLOW_DIAGNOSTICS: process.env.ALLOW_DIAGNOSTICS,
    ALLOW_PROD_DIAGNOSTICS: process.env.ALLOW_PROD_DIAGNOSTICS,
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    SMTP_SECURE: process.env.SMTP_SECURE,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASSWORD: process.env.SMTP_PASSWORD,
    MAIL_FROM: process.env.MAIL_FROM,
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

export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error("DATABASE_URL is not configured.");
  }
  return url;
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
  const isProd = process.env.NODE_ENV === "production";
  const region =
    process.env.S3_REGION?.trim() ||
    (!isProd ? process.env.AWS_REGION?.trim() : undefined);
  const bucket = process.env.S3_BUCKET?.trim();

  if (!region || !bucket) {
    throw new Error("S3_REGION and S3_BUCKET must be configured.");
  }

  // S3_* keys work everywhere (needed on Vercel, which has no IAM role). Without them the
  // AWS SDK uses its default chain (an IAM role on AWS hosting). The AWS_* names are only a
  // local development fallback.
  const accessKeyId =
    process.env.S3_ACCESS_KEY_ID?.trim() ||
    (!isProd ? process.env.AWS_ACCESS_KEY_ID?.trim() : undefined) ||
    undefined;
  const secretAccessKey =
    process.env.S3_SECRET_ACCESS_KEY?.trim() ||
    (!isProd ? process.env.AWS_SECRET_ACCESS_KEY?.trim() : undefined) ||
    undefined;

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

export interface MailEnv {
  host?: string;
  port: number;
  secure: boolean;
  user?: string;
  password?: string;
  from: string;
}

/** SMTP settings. Without SMTP_HOST (development only) emails are written to the server log. */
export function getMailEnv(): MailEnv {
  const env = getEnv();
  const secure = env.SMTP_SECURE;
  return {
    host: env.SMTP_HOST,
    port: env.SMTP_PORT ?? (secure ? 465 : 587),
    secure,
    user: env.SMTP_USER,
    password: env.SMTP_PASSWORD,
    from: env.MAIL_FROM ?? "Ser Accessories <no-reply@localhost>",
  };
}
