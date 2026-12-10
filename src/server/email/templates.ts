import { createTranslator } from "next-intl";
import type { Locale } from "@/i18n/routing";
import type { OutgoingEmail } from "./mailer";

type Messages = typeof import("@/messages/en.json");

/** Loads the message catalogue directly so emails can be built anywhere (routes, scripts, tests). */
async function translators(locale: Locale) {
  const messages = (
    locale === "ar"
      ? await import("@/messages/ar.json")
      : await import("@/messages/en.json")
  ).default as Messages;
  return {
    t: createTranslator({ locale, messages, namespace: "Email" }),
    brand: createTranslator({ locale, messages, namespace: "Brand" })("name"),
  };
}

/** HTML-escape text that came from a user (their name). */
function esc(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}

interface LayoutInput {
  locale: Locale;
  preheader: string;
  heading: string;
  paragraphs: string[];
  cta: { label: string; url: string };
  footnote: string;
  brand: string;
}

/** Table based layout so it renders in every mail client. Ivory, espresso and gold. */
function layout(input: LayoutInput): string {
  const dir = input.locale === "ar" ? "rtl" : "ltr";
  const align = dir === "rtl" ? "right" : "left";
  const serif = "'Cormorant Garamond', Georgia, 'Times New Roman', serif";
  const sans = "Manrope, 'Segoe UI', Helvetica, Arial, sans-serif";
  const body = input.paragraphs
    .map(
      (p) =>
        `<p style="margin:0 0 16px;font-family:${sans};font-size:16px;line-height:24px;color:#5c4a3d">${p}</p>`,
    )
    .join("");

  return `<!doctype html>
<html lang="${input.locale}" dir="${dir}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(input.heading)}</title></head>
<body style="margin:0;padding:0;background:#f6f1e7">
<span style="display:none;max-height:0;overflow:hidden">${esc(input.preheader)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6f1e7">
<tr><td align="center" style="padding:40px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fbf8f2;border:1px solid #e6dccb;border-radius:16px">
<tr><td style="padding:40px 40px 8px;text-align:${align}">
<p style="margin:0 0 32px;font-family:${serif};font-size:28px;line-height:32px;font-weight:600;color:#2b1d14">${esc(input.brand)}</p>
<h1 style="margin:0 0 16px;font-family:${serif};font-size:30px;line-height:36px;font-weight:600;color:#2b1d14">${esc(input.heading)}</h1>
${body}
</td></tr>
<tr><td style="padding:8px 40px 32px;text-align:${align}">
<a href="${input.cta.url}" style="display:inline-block;background:#2b1d14;color:#f6f1e7;font-family:${sans};font-size:16px;line-height:24px;font-weight:600;text-decoration:none;padding:12px 24px;border-radius:8px">${esc(input.cta.label)}</a>
<p style="margin:24px 0 0;font-family:${sans};font-size:12px;line-height:16px;color:#5c4a3d;word-break:break-all" dir="ltr">${input.cta.url}</p>
</td></tr>
<tr><td style="padding:24px 40px;border-top:1px solid #e6dccb;text-align:${align}">
<p style="margin:0;font-family:${sans};font-size:12px;line-height:16px;color:#7f6130">${esc(input.footnote)}</p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

export async function verificationEmail(params: {
  locale: Locale;
  to: string;
  name: string;
  url: string;
  hours: number;
}): Promise<OutgoingEmail> {
  const { t, brand } = await translators(params.locale);
  const greeting = t("greeting", { name: params.name });
  const lines = [
    greeting,
    t("verify.body"),
    t("verify.expires", { hours: params.hours }),
  ];

  return {
    to: params.to,
    subject: t("verify.subject"),
    html: layout({
      locale: params.locale,
      brand,
      preheader: t("verify.body"),
      heading: t("verify.heading"),
      paragraphs: lines.map(esc),
      cta: { label: t("verify.cta"), url: params.url },
      footnote: t("verify.ignore"),
    }),
    text: [
      ...lines,
      "",
      `${t("verify.cta")}: ${params.url}`,
      "",
      t("verify.ignore"),
    ].join("\n"),
  };
}

export async function passwordResetEmail(params: {
  locale: Locale;
  to: string;
  name: string;
  url: string;
  minutes: number;
}): Promise<OutgoingEmail> {
  const { t, brand } = await translators(params.locale);
  const lines = [
    t("greeting", { name: params.name }),
    t("reset.body"),
    t("reset.expires", { minutes: params.minutes }),
  ];

  return {
    to: params.to,
    subject: t("reset.subject"),
    html: layout({
      locale: params.locale,
      brand,
      preheader: t("reset.body"),
      heading: t("reset.heading"),
      paragraphs: lines.map(esc),
      cta: { label: t("reset.cta"), url: params.url },
      footnote: t("reset.ignore"),
    }),
    text: [...lines, "", `${t("reset.cta")}: ${params.url}`, "", t("reset.ignore")].join(
      "\n",
    ),
  };
}

/** Sent when someone tries to register with an address that already has an account. */
export async function existingAccountEmail(params: {
  locale: Locale;
  to: string;
  name: string;
  signInUrl: string;
}): Promise<OutgoingEmail> {
  const { t, brand } = await translators(params.locale);
  const lines = [t("greeting", { name: params.name }), t("existing.body")];

  return {
    to: params.to,
    subject: t("existing.subject"),
    html: layout({
      locale: params.locale,
      brand,
      preheader: t("existing.body"),
      heading: t("existing.heading"),
      paragraphs: lines.map(esc),
      cta: { label: t("existing.cta"), url: params.signInUrl },
      footnote: t("existing.ignore"),
    }),
    text: [
      ...lines,
      "",
      `${t("existing.cta")}: ${params.signInUrl}`,
      "",
      t("existing.ignore"),
    ].join("\n"),
  };
}
