import "server-only";
import { randomBytes } from "node:crypto";
import { insert, one, sql } from "../db";
import { sendEmail, wrapEmail } from "../email";
import { getSettings, invalidateCache } from "../site";
import { badRequest, baseUrl, escapeHtml, isEmail } from "../util";
import type { Route } from "../router";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const token = () => randomBytes(16).toString("hex");
const clean = (v: unknown, max = 10_000) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const formRoutes: Route[] = [
  // state: pending | confirmed | already | invalid
  ["POST", "/api/newsletter/subscribe", { limit: true }, async ({ req, json }) => {
    const body = await json();
    const s = await getSettings();
    if (clean(body.website)) return { state: "pending" }; // bot honeypot
    const email = clean(body.email, 300).toLowerCase();
    if (!email || !isEmail(email)) return { state: "invalid" };

    let sub = await one<Row>(`select * from subscribers where email = $1`, [email]);
    if (sub?.confirmed && !sub.unsubscribed) return { state: "already" };
    if (!sub) {
      const id = await insert("subscribers", { email, name: clean(body.name, 100) || null, source: clean(body.source, 60) || null, token: token() });
      sub = (await one<Row>(`select * from subscribers where id = $1`, [id]))!;
    }

    if (!s.doubleOptIn) {
      await sql(`update subscribers set confirmed = true, unsubscribed = false, "confirmedAt" = coalesce("confirmedAt", now()) where id = $1`, [sub.id]);
      invalidateCache();
      return { state: "confirmed" };
    }

    const t = token();
    await sql(`update subscribers set token = $1, unsubscribed = false where id = $2`, [t, sub.id]);
    const link = `${baseUrl(s.siteUrl, req)}/newsletter/confirm?token=${t}`;
    const html = `
      <p>Hi there 👋</p>
      <p>Please confirm you want to receive <strong>${escapeHtml(s.newsletterName)}</strong>.</p>
      <p><a href="${link}" style="display:inline-block;background:${s.accentColor};color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">Confirm my subscription</a></p>
      <p style="font-size:13px;color:#7a8191">If you didn't sign up, ignore this email and nothing will happen.</p>`;
    await sendEmail(s, email, `Confirm your subscription to ${s.newsletterName}`, wrapEmail(s, html));
    return { state: "pending" };
  }],

  ["POST", "/api/newsletter/confirm", {}, async ({ json }) => {
    const t = clean((await json()).token, 100);
    const sub = t ? await one<Row>(`select id from subscribers where token = $1`, [t]) : null;
    if (!sub) return { ok: false };
    await sql(`update subscribers set confirmed = true, unsubscribed = false, "confirmedAt" = coalesce("confirmedAt", now()) where id = $1`, [sub.id]);
    invalidateCache();
    return { ok: true };
  }],

  ["POST", "/api/newsletter/unsubscribe", {}, async ({ json }) => {
    const t = clean((await json()).token, 100);
    const sub = t ? await one<Row>(`select id from subscribers where token = $1`, [t]) : null;
    if (!sub) return { ok: false };
    await sql(`update subscribers set unsubscribed = true where id = $1`, [sub.id]);
    invalidateCache();
    return { ok: true };
  }],

  ["POST", "/api/contact", { limit: true }, async ({ json }) => {
    const body = await json();
    if (clean(body.website)) return { ok: true }; // bot honeypot
    const name = clean(body.name), email = clean(body.email), subject = clean(body.subject), message = clean(body.message, 20_000);
    const errors: Record<string, string> = {};
    if (!name || name.length > 100) errors.name = "Please tell me your name.";
    if (!email || !isEmail(email)) errors.email = "Enter a valid email address.";
    if (!subject || subject.length > 200) errors.subject = "Add a short subject.";
    if (message.length < 10 || message.length > 5000) errors.message = "Write at least a sentence (10+ characters).";
    if (Object.keys(errors).length) throw badRequest({ errors });

    const s = await getSettings();
    const intent = clean(body.intent, 60);
    await insert("messages", { intent, name, email, subject, message });
    if (s.notifyOnContact && s.contactEmail) {
      await sendEmail(s, s.contactEmail, `[${s.siteName}] ${intent}: ${subject}`, wrapEmail(s,
        `<p><strong>${escapeHtml(name)}</strong> &lt;${escapeHtml(email)}&gt; wrote:</p><p style="white-space:pre-wrap">${escapeHtml(message)}</p>`));
    }
    return { ok: true };
  }],
];
