import nodemailer, { type Transporter } from "nodemailer";
import { getMailEnv } from "@/server/config/env";
import { logError, logInfo } from "@/server/logger";

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

const globalForMail = globalThis as typeof globalThis & { _serMailer?: Transporter };

function getTransport(): Transporter | null {
  const env = getMailEnv();
  if (!env.host) return null;
  if (!globalForMail._serMailer) {
    globalForMail._serMailer = nodemailer.createTransport({
      host: env.host,
      port: env.port,
      secure: env.secure,
      ...(env.user ? { auth: { user: env.user, pass: env.password ?? "" } } : {}),
    });
  }
  return globalForMail._serMailer;
}

/**
 * Sends an email over SMTP. In development without SMTP_HOST the message (including
 * its link) is printed to the server log instead, so sign up can be tested locally.
 */
export async function sendEmail(message: OutgoingEmail): Promise<void> {
  const env = getMailEnv();
  const transport = getTransport();

  if (!transport) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("SMTP is not configured");
    }
    console.info(
      `\n[mail:dev] To: ${message.to}\n[mail:dev] Subject: ${message.subject}\n${message.text}\n`,
    );
    return;
  }

  try {
    await transport.sendMail({ from: env.from, ...message });
    logInfo("mail.sent", { subject: message.subject });
  } catch (error) {
    logError("mail.send", error);
    throw error;
  }
}
