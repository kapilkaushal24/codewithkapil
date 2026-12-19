import "server-only";
import nodemailer from "nodemailer";
import type { Settings } from "./site";
import { escapeHtml } from "./util";

export function mailer(s: Settings) {
  if (!s.smtpHost || !s.smtpFrom) return null;
  const transport = nodemailer.createTransport({
    host: s.smtpHost,
    port: s.smtpPort || 587,
    secure: s.smtpSsl || s.smtpPort === 465,
    auth: s.smtpUser ? { user: s.smtpUser, pass: s.smtpPassword ?? "" } : undefined,
    pool: true,
  });
  return {
    async send(to: string, subject: string, html: string) {
      try {
        await transport.sendMail({ from: { name: s.siteName, address: s.smtpFrom! }, to, subject, html });
        return true;
      } catch (err) {
        console.error(`[email] Could not send to ${to}:`, err);
        return false;
      }
    },
    close: () => transport.close(),
  };
}

/** Sends one email, or logs it when SMTP is not set up yet. */
export async function sendEmail(s: Settings, to: string, subject: string, html: string) {
  const m = mailer(s);
  if (!m) {
    console.warn(`[email] SMTP is not configured. Email to ${to} with subject '${subject}' was not sent. Body:\n${html}`);
    return false;
  }
  try { return await m.send(to, subject, html); } finally { m.close(); }
}

export const wrapEmail = (s: Settings, bodyHtml: string, footerHtml = "") => `
<div style="font-family:Segoe UI,Arial,sans-serif;max-width:620px;margin:auto;padding:24px;color:#1b1f29;line-height:1.6">
  <div style="font-weight:700;font-size:18px;margin-bottom:16px;color:${s.accentColor}">${escapeHtml(s.siteName)}</div>
  ${bodyHtml}
  <hr style="border:none;border-top:1px solid #e3e6ee;margin:28px 0 12px">
  <div style="font-size:12px;color:#7a8191">${footerHtml}</div>
</div>`;
