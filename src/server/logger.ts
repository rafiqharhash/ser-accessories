type LogMetaValue = string | number | boolean | undefined;

const REDACTED_PATTERNS: Array<[RegExp, string]> = [
  [/mongodb(?:\+srv)?:\/\/[^\s"']+/gi, "[REDACTED_URI]"],
  [/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED_TOKEN]"],
  [/eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, "[REDACTED_JWT]"],
  [/\b(?:receipts|custom)\/[0-9]{4}\/[0-9]{2}\/[^\s"']+/gi, "[REDACTED_KEY]"],
  [/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED_EMAIL]"],
  [/(?:\+?20|0020)?0?1[0125]\d{8}\b/g, "[REDACTED_PHONE]"],
  [/(?:AKIA|ASIA)[0-9A-Z]{16}/g, "[REDACTED_AWS_KEY]"],
];

function sanitizeMessage(raw: string): string {
  let clean = raw.replace(/[\r\n\t]+/g, " ").trim();
  for (const [pattern, replacement] of REDACTED_PATTERNS) {
    clean = clean.replace(pattern, replacement);
  }
  return clean.slice(0, 200);
}

function sanitizeMeta(
  meta?: Record<string, LogMetaValue>,
): Record<string, string | number | boolean> | undefined {
  if (!meta) return undefined;
  const result: Record<string, string | number | boolean> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (v === undefined) continue;
    result[k] = typeof v === "string" ? sanitizeMessage(v) : v;
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

export function logError(
  context: string,
  error: unknown,
  meta?: Record<string, LogMetaValue>,
): void {
  const errName = error instanceof Error ? error.name : typeof error;
  const errCode =
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (typeof (error as { code?: unknown }).code === "string" ||
      typeof (error as { code?: unknown }).code === "number")
      ? String((error as { code: string | number }).code)
      : undefined;

  const rawMessage = error instanceof Error ? error.message : String(error);

  console.error(
    JSON.stringify({
      level: "error",
      context,
      name: errName,
      ...(errCode ? { code: errCode } : {}),
      message: sanitizeMessage(rawMessage),
      ...(meta ? { meta: sanitizeMeta(meta) } : {}),
      ts: new Date().toISOString(),
    }),
  );
}

export function logInfo(context: string, meta?: Record<string, LogMetaValue>): void {
  console.info(
    JSON.stringify({
      level: "info",
      context,
      ...(meta ? { meta: sanitizeMeta(meta) } : {}),
      ts: new Date().toISOString(),
    }),
  );
}

export function logWarn(context: string, meta?: Record<string, LogMetaValue>): void {
  console.warn(
    JSON.stringify({
      level: "warn",
      context,
      ...(meta ? { meta: sanitizeMeta(meta) } : {}),
      ts: new Date().toISOString(),
    }),
  );
}
