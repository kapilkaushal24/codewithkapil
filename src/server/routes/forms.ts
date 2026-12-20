import "server-only";
import { randomBytes } from "node:crypto";
import { insert, one, onLiveData, sql } from "../db";
import { emailProvider, sendEmail, wrapEmail } from "../email";
import { getSettings, invalidateCache } from "../site";
import { badRequest, baseUrl, escapeHtml, isEmail } from "../util";
import { recordVisit } from "../visits";
import type { Route } from "../router";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const token = () => randomBytes(16).toString("hex");
const clean = (v: unknown, max = 10_000) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const formRoutes: Route[] = [
  // ── Counts a page view (see visits.ts). The signed-in admin and local development on the live database are not counted. ──
  ["POST", "/api/visit", {}, async ({ req, json, session, ip }) => {
    if (!session && !onLiveData()) await recordVisit(req.headers, ip, (await json()) ?? {});
    return { ok: true };
  }],

  // state: pending | confirmed | already | invalid
  ["POST", "/api/newsletter/subscribe", { limit: true }, async ({ req, json }) => {
    const body = await json();
    const s = await getSettings();
    if (clean(body.website)) return { state: "pending" }; // bot honeypot
    const email = clean(body.email, 300).toLowerCase();
    if (!email || !isEmail(email)) return { state: "invalid" };

    // a free download requested with this signup, delivered once the address is confirmed
    const freebieSlug = clean(body.freebie, 200);
    const freebie = freebieSlug ? await one<Row>(`select slug, title, "fileUrl" from freebies where slug = $1 and "isActive"`, [freebieSlug]) : null;
    const download = freebie ? { title: freebie.title, url: freebie.fileUrl } : undefined;

    let sub = await one<Row>(`select * from subscribers where email = $1`, [email]);
    if (sub?.confirmed && !sub.unsubscribed) return { state: "already", download };
    if (!sub) {
      const source = freebie ? `download:${freebie.slug}` : clean(body.source, 60) || null;
      const id = await insert("subscribers", { email, name: clean(body.name, 100) || null, source, token: token() });
      sub = (await one<Row>(`select * from subscribers where id = $1`, [id]))!;
    }

    // Without an email service a confirmation email can never arrive, so confirm straight away
    if (!s.doubleOptIn || !emailProvider(s)) {
      await sql(`update subscribers set confirmed = true, unsubscribed = false, "confirmedAt" = coalesce("confirmedAt", now()) where id = $1`, [sub.id]);
      invalidateCache();
      return { state: "confirmed", download };
    }

    const t = token();
    await sql(`update subscribers set token = $1, unsubscribed = false where id = $2`, [t, sub.id]);
    const link = `${baseUrl(s.siteUrl, req)}/newsletter/confirm?token=${t}${freebie ? `&free=${encodeURIComponent(freebie.slug)}` : ""}`;
    const html = `
      <p>Hi there 👋</p>
      <p>Please confirm you want to receive <strong>${escapeHtml(s.newsletterName)}</strong>.${freebie ? ` Your free download, <strong>${escapeHtml(freebie.title)}</strong>, is on the page that opens.` : ""}</p>
      <p><a href="${link}" style="display:inline-block;background:${s.accentColor};color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600">${freebie ? "Confirm and get my download" : "Confirm my subscription"}</a></p>
      <p style="font-size:13px;color:#7a8191">If you didn't sign up, ignore this email and nothing will happen.</p>`;
    const sent = await sendEmail(s, email, `Confirm your subscription to ${s.newsletterName}`, wrapEmail(s, html));
    if (!sent.ok) {
      // the email service is set up but refused this one: don't leave the reader waiting for nothing
      await sql(`update subscribers set confirmed = true, "confirmedAt" = coalesce("confirmedAt", now()) where id = $1`, [sub.id]);
      invalidateCache();
      return { state: "confirmed", download };
    }
    return { state: "pending" };
  }],

  ["POST", "/api/newsletter/confirm", {}, async ({ json }) => {
    const body = await json();
    const t = clean(body.token, 100);
    const sub = t ? await one<Row>(`select id from subscribers where token = $1`, [t]) : null;
    if (!sub) return { ok: false };
    await sql(`update subscribers set confirmed = true, unsubscribed = false, "confirmedAt" = coalesce("confirmedAt", now()) where id = $1`, [sub.id]);
    invalidateCache();
    const free = clean(body.free, 200);
    const f = free ? await one<Row>(`select title, "fileUrl" from freebies where slug = $1 and "isActive"`, [free]) : null;
    return { ok: true, download: f ? { title: f.title, url: f.fileUrl } : undefined };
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
