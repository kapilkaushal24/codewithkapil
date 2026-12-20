import "server-only";
import nodemailer from "nodemailer";
import type { Settings } from "./site";
import { EMAIL_IMAGES } from "./email-images";
import { imageId, type Email } from "./email-template";

/*
 * Email goes out through the first service that is set up:
 *   1. Resend (free tier: 3,000 emails a month) — RESEND_API_KEY, or the key in Settings → Email.
 *   2. SMTP (Gmail app password, Brevo, Zoho…) — SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASSWORD, or Settings → Email.
 * Environment variables win over the admin settings, so secrets can stay out of the database.
 * With neither, nothing is sent and the email is written to the server log.
 */
const env = (k: string) => process.env[k]?.trim() || null;

function config(s: Settings) {
  const from = env("EMAIL_FROM") ?? s.smtpFrom ?? null;
  const resendKey = env("RESEND_API_KEY") ?? s.resendApiKey ?? null;
  const host = env("SMTP_HOST") ?? s.smtpHost ?? null;
  const port = Number(env("SMTP_PORT") ?? s.smtpPort ?? 587) || 587;
  const user = env("SMTP_USER") ?? s.smtpUser ?? null;
  const pass = env("SMTP_PASSWORD") ?? s.smtpPassword ?? "";
  // Resend lets you test from its shared address before your domain is verified
  if (resendKey) return { kind: "resend" as const, resendKey, from: from ?? "onboarding@resend.dev" };
  if (host) return { kind: "smtp" as const, host, port, user, pass, // 587, 25 and 2525 start unencrypted and upgrade with STARTTLS; forcing TLS there fails
    secure: port === 465 || (s.smtpSsl && ![587, 25, 2525].includes(port)), from: from ?? user };
  return null;
}

/** Name of the service in use, for messages in the admin panel. */
export function emailServiceName(s: Settings) {
  const c = config(s);
  if (!c) return "nothing";
  return c.kind === "resend" ? "Resend" : /(^|\.)gmail\.com$/i.test(c.host) ? "Gmail" : `SMTP (${c.host})`;
}

/** Which email service is in use, or null when email isn't set up. */
export function emailProvider(s: Settings): "resend" | "smtp" | null {
  const c = config(s);
  return c && c.from ? c.kind : null;
}

/** replyTo: where a reply goes. unsubscribe: page that shows as "Unsubscribe" next to the sender in Gmail and others. */
export interface SendOptions { replyTo?: string; unsubscribe?: string }
export interface Mailer { send(to: string, email: Email, options?: SendOptions): Promise<boolean>; lastError: string | null; close(): void }

const listHeaders = (o: SendOptions) => (o.unsubscribe ? { "List-Unsubscribe": `<${o.unsubscribe}>` } : undefined);

export function mailer(s: Settings): Mailer | null {
  const c = config(s);
  if (!c || !c.from) return null;
  const from = { name: s.siteName, address: c.from };

  if (c.kind === "resend") {
    const m: Mailer = {
      lastError: null,
      async send(to, email, o = {}) {
        try {
          const res = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: { Authorization: `Bearer ${c.resendKey}`, "Content-Type": "application/json" },
            body: JSON.stringify({ from: `${from.name} <${from.address}>`, to: [to], subject: email.subject, html: email.html, text: email.text, reply_to: o.replyTo, headers: listHeaders(o),
              attachments: email.images.map((n) => ({ filename: n, content: EMAIL_IMAGES[n].base64, content_type: EMAIL_IMAGES[n].type, content_id: imageId(n) })) }),
          });
          if (res.ok) return true;
          m.lastError = `Resend said ${res.status}: ${(await res.text()).slice(0, 300)}`;
        } catch (err) { m.lastError = (err as Error).message; }
        console.error(`[email] Could not send to ${to}: ${m.lastError}`);
        return false;
      },
      close() {},
    };
    return m;
  }

  const transport = nodemailer.createTransport({
    host: c.host, port: c.port, secure: c.secure, pool: true,
    auth: c.user ? { user: c.user, pass: c.pass } : undefined,
  });
  const m: Mailer = {
    lastError: null,
    async send(to, email, o = {}) {
      try {
        await transport.sendMail({
          from, to, subject: email.subject, html: email.html, text: email.text, replyTo: o.replyTo, headers: listHeaders(o),
          attachments: email.images.map((n) => ({ filename: n, content: EMAIL_IMAGES[n].base64, encoding: "base64", contentType: EMAIL_IMAGES[n].type, cid: imageId(n), contentDisposition: "inline" as const })),
        });
        return true;
      }
      catch (err) { m.lastError = (err as Error).message; console.error(`[email] Could not send to ${to}:`, err); return false; }
    },
    close: () => transport.close(),
  };
  return m;
}

/** Sends one email, or logs it when email is not set up yet. Returns the error text on failure. */
export async function sendEmail(s: Settings, to: string, email: Email, options?: SendOptions): Promise<{ ok: boolean; error?: string }> {
  const m = mailer(s);
  if (!m) {
    console.warn(`[email] Email is not set up. Email to ${to} with subject '${email.subject}' was not sent. Body:\n${email.text}`);
    return { ok: false, error: "Email isn't set up yet." };
  }
  try { const ok = await m.send(to, email, options); return ok ? { ok } : { ok, error: m.lastError ?? "Unknown error" }; }
  finally { m.close(); }
}
