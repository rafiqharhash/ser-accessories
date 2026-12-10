import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const isProd = process.env.NODE_ENV === "production";
const s3RegionRaw =
  process.env.S3_REGION?.trim() ||
  (!isProd ? process.env.AWS_REGION?.trim() : undefined) ||
  "eu-central-1";
const s3Region = s3RegionRaw.replace(/[^a-z0-9-]/gi, "");

const s3Origins = `https://*.s3.${s3Region}.amazonaws.com https://s3.${s3Region}.amazonaws.com`;

const cspDirectives = [
  "default-src 'self'",
  `img-src 'self' data: blob: ${s3Origins}`,
  `connect-src 'self' ${s3Origins}`,
  "font-src 'self' data:",
  // `'unsafe-inline'` is required here because CSP is configured statically in `next.config.ts`
  // (without per-request nonces) for Next.js App Router inline RSC hydration scripts and JSON-LD.
  isProd
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  // `'unsafe-inline'` is required for React/Next.js inline style attributes (`next/image`, progress bars, transforms).
  "style-src 'self' 'unsafe-inline'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: cspDirectives },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  ...(isProd
    ? [
        {
          key: "Strict-Transport-Security",
          value: "max-age=63072000; includeSubDomains; preload",
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  images: {
    localPatterns: [
      { pathname: "/api/media/**", search: "" },
      { pathname: "/products/**", search: "" },
      { pathname: "/images/**", search: "" },
      { pathname: "/og-default.png", search: "" },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default withNextIntl(nextConfig);
