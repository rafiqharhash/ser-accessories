/** Small fetch wrapper for /api/account/*: returns an error code the forms can translate. */
export interface AccountResult {
  ok: boolean;
  /** API error code (e.g. EMAIL_NOT_VERIFIED) or the first field error code. */
  code?: string;
}

export async function callAccountApi(
  path: string,
  body: unknown,
  method: "POST" | "PATCH" = "POST",
): Promise<AccountResult> {
  try {
    const response = await fetch(`/api/account/${path}`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.ok) return { ok: true };
    const json = (await response.json().catch(() => ({}))) as {
      error?: { code?: string; details?: Record<string, string[] | undefined> };
    };
    const fieldCode =
      json.error?.details && Object.values(json.error.details).flat().find(Boolean);
    return { ok: false, code: fieldCode ?? json.error?.code ?? "GENERIC" };
  } catch {
    return { ok: false, code: "NETWORK" };
  }
}

/** Only same-site paths are accepted as a post sign-in destination. */
export function safeNextPath(next: string | undefined, fallback = "/account"): string {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\")
    ? next
    : fallback;
}
