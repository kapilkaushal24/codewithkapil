import "server-only";
import { splitIssue } from "@/lib/covers";
type EmailImage = "logo.png" | "newsletter.jpg" | "kapil.jpg";
import type { Settings } from "./site";
import { escapeHtml } from "./util";

/*
 * The one layout every email uses: dark header with the logo, art and title, a light reading card, a dark footer.
 * Email apps ignore most modern CSS, so this is tables with inline styles, and the pictures are JPG/PNG (SVG and WebP
 * don't show in every inbox) loaded from the website's /images/email folder.
 */
export interface EmailContent {
  /** Site root, without a trailing slash. Links and pictures in emails need full addresses. */
  root: string;
  eyebrow: string;
  title: string;
  /** Inbox preview line, shown after the subject. */
  preview: string;
  /** Trusted HTML: escape anything a visitor typed before it gets here. */
  body: string;
  button?: { text: string; url: string };
  /** Small print under the button (HTML). */
  note?: string;
  /** First footer line: why the reader gets this (HTML). */
  footer?: string;
  /** Show the envelope art in the header. */
  art?: boolean;
  /** End with Kapil's photo and name. */
  signed?: boolean;
}

export interface Email { subject: string; html: string; text: string }

/** Address of a picture that travels inside the email. */

const SANS = `'Bricolage Grotesque','Segoe UI',Roboto,Helvetica,Arial,sans-serif`;
const MONO = `'Geist Mono',Consolas,Menlo,'Courier New',monospace`;
const INK = "#16161d", MUTED = "#666478", LINE = "#e6e3f2", NIGHT = "#08080a", PAPER = "#ffffff", PAGE = "#eeecf7";

const hex = (v: unknown, fallback: string) => (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v.trim()) ? v.trim() : fallback);
const link = (v: unknown) => (typeof v === "string" && /^https?:\/\//i.test(v.trim()) ? escapeHtml(v.trim()) : null);

/** Puts styles on the plain tags that Markdown produces. Styles in a <style> block are dropped by some inboxes. */
function styleBody(html: string, accent: string) {
  const styles: Record<string, string> = {
    h1: `margin:30px 0 10px;font:700 24px/1.25 ${SANS};color:${INK}`,
    h2: `margin:30px 0 10px;font:700 21px/1.3 ${SANS};color:${INK}`,
    h3: `margin:24px 0 8px;font:700 17px/1.35 ${SANS};color:${INK}`,
    h4: `margin:20px 0 6px;font:700 16px/1.4 ${SANS};color:${INK}`,
    p: "margin:0 0 16px",
    ul: "margin:0 0 16px;padding-left:22px",
    ol: "margin:0 0 16px;padding-left:22px",
    li: "margin:0 0 6px",
    a: `color:${accent};font-weight:600;text-decoration:underline`,
    blockquote: `margin:0 0 16px;padding:12px 18px;border-left:4px solid ${accent};background:#f6f4fe`,
    img: "display:block;width:100%;max-width:100%;height:auto;border:0;border-radius:12px;margin:0 0 16px",
    table: "width:100%;border-collapse:collapse;margin:0 0 16px;font-size:14px",
    th: `padding:8px 10px;border:1px solid ${LINE};background:#f6f4fe;text-align:left`,
    td: `padding:8px 10px;border:1px solid ${LINE};text-align:left`,
    hr: `border:0;border-top:1px solid ${LINE};margin:26px 0`,
    pre: `margin:0 0 16px;padding:16px 18px;background:#0b0b10;color:#e9e6ff;border-radius:12px;font:13px/1.6 ${MONO};white-space:pre-wrap;word-break:break-word`,
    code: `padding:2px 6px;background:#f0edfd;border-radius:5px;font-family:${MONO};font-size:.88em;color:#3f2fa8`,
  };
  // code blocks first, so the code inside them doesn't get the inline-code look
  return html
    .replace(/<blockquote>[\s\S]*?<\/blockquote>/g, (q) => q.replace(/<p>(?![\s\S]*<p>)/, `<p style="margin:0">`))
    .replace(/<pre><code[^>]*>/g, `<pre style="${styles.pre}"><code style="font-family:inherit;color:inherit">`)
    .replace(/<(h[1-4]|p|ul|ol|li|a|blockquote|img|table|th|td|hr|pre|code)(?=[\s>/])([^>]*)>/g, (all, tag: string, rest: string) =>
      /\sstyle=/.test(rest) ? all : `<${tag} style="${styles[tag]}"${rest}>`);
}

/** Plain-text copy of the email. Having one helps with spam filters and text-only readers. */
function toText(html: string) {
  return html
    .replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g, (_, url: string, t: string) => (t.trim() === url ? url : `${t} (${url})`))
    .replace(/<li\b[^>]*>/g, "- ").replace(/<br\s*\/?>|<\/(p|h\d|li|pre|tr|blockquote|ul|ol)>/g, "\n")
    .replace(/<\/(td|th)>/g, "  ").replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

export function renderEmail(s: Settings, subject: string, c: EmailContent): Email {
  const root = c.root.replace(/\/+$/, "");
  // Pictures load from the website. Pictures sent inside the email showed as broken images plus attachments in the Gmail app.
  // ?v= changes the address, so inboxes that remembered an old failed load fetch them fresh.
  const pic = (name: EmailImage) => `${root}/images/email/${name}?v=3`;
  const accent = hex(s.accentColor, "#7b61ff"), lime = hex(s.accentColor2, "#c8f560");
  const name = escapeHtml(s.siteName);
  const author = escapeHtml(String(s.authorName || s.siteName));
  const tagline = escapeHtml(String(s.tagline ?? ""));
  const socials = ([["LinkedIn", s.linkedInUrl], ["YouTube", s.youTubeUrl], ["Instagram", s.instagramUrl], ["X", s.xUrl], ["GitHub", s.gitHubUrl], ["Book a call", s.topmateUrl]] as const)
    .flatMap(([label, url]) => { const u = link(url); return u ? [`<a href="${u}" style="color:#d9d4f5;text-decoration:none;white-space:nowrap">${label}</a>`] : []; })
    .join(` <span style="color:#4a4660">&nbsp;·&nbsp;</span> `);
  const footer = (c.footer ?? "").replace(/<a /g, `<a style="color:#d9d4f5;text-decoration:underline" `);

  const button = c.button ? `
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr><td bgcolor="${accent}" style="background:${accent};border-radius:999px">
        <a href="${escapeHtml(c.button.url)}" style="display:inline-block;padding:15px 26px;font:700 16px/1.2 ${SANS};color:#ffffff;text-decoration:none">${escapeHtml(c.button.text)}</a>
      </td></tr></table>` : "";
  const note = c.note ? `<p style="margin:0;font-size:13px;line-height:1.6;color:${MUTED}">${c.note}</p>` : "";
  const signature = c.signed ? `
      <table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:28px;border-top:1px solid ${LINE};width:100%"><tr>
        <td width="52" style="padding:20px 14px 0 0"><img src="${pic("kapil.jpg")}" width="52" height="52" alt="" style="display:block;border-radius:50%;border:0"></td>
        <td style="padding-top:20px;font:14px/1.45 ${SANS};color:${MUTED}"><strong style="font-size:16px;color:${INK}">${author}</strong>${s.authorTitle ? `<br>${escapeHtml(String(s.authorTitle))}` : ""}</td>
      </tr></table>` : "";

  const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>${escapeHtml(subject)}</title>
<style>:root{color-scheme:light only}@media(max-width:480px){.px{padding-left:22px!important;padding-right:22px!important}.title{font-size:26px!important}.tag{display:none!important}}</style></head>
<body style="margin:0;padding:0;background:${PAGE}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${PAGE}">${escapeHtml(c.preview)}${"&#847;&zwnj;&nbsp;".repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${PAGE}" style="background:${PAGE}"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" bgcolor="${NIGHT}" style="width:100%;max-width:600px;background:${NIGHT};border-radius:20px;overflow:hidden">
  <tr><td class="px" bgcolor="${NIGHT}" style="background:${NIGHT};padding:22px 36px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td><a href="${root}" style="text-decoration:none"><img src="${pic("logo.png")}" width="36" height="36" alt="" style="display:inline-block;vertical-align:middle;border:0"><span style="padding-left:10px;font:700 17px/36px ${SANS};color:#ffffff;vertical-align:middle">${name}</span></a></td>
      <td class="tag" align="right" style="font:12px/1.4 ${MONO};color:#8d88a6">${tagline}</td>
    </tr></table>
  </td></tr>${c.art ? `
  <tr><td bgcolor="${NIGHT}" style="background:${NIGHT}"><img src="${pic("newsletter.jpg")}" width="600" alt="" style="display:block;width:100%;height:auto;border:0"></td></tr>` : ""}
  <tr><td class="px" bgcolor="${NIGHT}" style="background:${NIGHT};padding:${c.art ? "14px" : "18px"} 36px 34px">
    <span style="display:inline-block;padding:5px 12px;border-radius:999px;background:${lime};font:700 11px/1.5 ${MONO};letter-spacing:.06em;text-transform:uppercase;color:#0b0b10">${escapeHtml(c.eyebrow)}</span>
    <h1 class="title" style="margin:14px 0 0;font:700 30px/1.18 ${SANS};letter-spacing:-.02em;color:#ffffff">${escapeHtml(c.title)}</h1>
  </td></tr>
  <tr><td height="4" bgcolor="${accent}" style="height:4px;line-height:4px;font-size:0;background:${accent}">&nbsp;</td></tr>
  <tr><td class="px" bgcolor="${PAPER}" style="background:${PAPER};padding:34px 36px;font:16px/1.65 ${SANS};color:${INK};word-break:break-word">
    ${styleBody(c.body, accent)}${button}${note}${signature}
  </td></tr>
  <tr><td class="px" bgcolor="${NIGHT}" style="background:${NIGHT};padding:26px 36px 30px;font:13px/1.7 ${SANS};color:#8d88a6">
    ${socials ? `<div style="margin-bottom:12px">${socials}</div>` : ""}${footer ? `<div>${footer}</div>` : ""}
    <div>Sent by ${author} from <a href="${root}" style="color:#d9d4f5;text-decoration:underline">${escapeHtml(root.replace(/^https?:\/\//, ""))}</a></div>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;

  const text = [c.title, toText(c.body), c.button && `${c.button.text}:\n${c.button.url}`, c.note && toText(c.note), "--", c.footer && toText(c.footer), `${s.siteName}: ${root}`]
    .filter(Boolean).join("\n\n");
  return { subject, html, text };
}

// ── The emails the site sends ──

export function confirmEmail(s: Settings, root: string, url: string, download?: string): Email {
  return renderEmail(s, `Confirm your subscription to ${s.newsletterName}`, {
    root, art: true, signed: true,
    eyebrow: "One click left",
    title: download ? "Confirm your email to get your download" : `Confirm your spot on ${s.newsletterName}`,
    preview: download ? `Your download, ${download}, is on the page that opens.` : "Tap the button and you're in.",
    body: `<p>Hi there,</p><p>Thanks for signing up for <strong>${escapeHtml(s.newsletterName)}</strong>. Please confirm this is your email address.${
      download ? ` Your free download, <strong>${escapeHtml(download)}</strong>, is on the page that opens.` : ""}</p>`,
    button: { text: download ? "Confirm and get my download" : "Confirm my subscription", url },
    note: "Didn't sign up? Ignore this email and nothing will happen.",
  });
}

/**
 * The opening of an issue: the blocks before its first heading, up to about 130 words.
 * The email carries only this; the full issue is read on the website.
 */
export function issueTeaser(bodyHtml: string, preview?: string | null) {
  const intro = bodyHtml.split(/<h[1-6][\s>]/i)[0];
  const blocks = intro.match(/<(p|ul|ol|blockquote)[\s>][\s\S]*?<\/\1>/gi) ?? [];
  const words = (h: string) => toText(h).split(/\s+/).filter(Boolean).length;
  const out: string[] = [];
  let count = 0;
  for (const b of blocks) {
    if (out.length && (out.length >= 4 || count + words(b) > 130)) break;
    out.push(b); count += words(b);
  }
  // Don't end on a lead-in label such as "What you'll learn:" whose list was cut off
  const label = (h: string) => /^<p[\s>]/i.test(h) && words(h) <= 8 && (/:\s*<\/p>$/i.test(h) || /^<p[^>]*>\s*<(strong|b)>[\s\S]*<\/\1>\s*:?\s*<\/p>$/i.test(h));
  while (out.length > 1 && label(out[out.length - 1])) out.pop();
  if (!out.length && preview) out.push(`<p>${escapeHtml(preview)}</p>`);
  return out.join("\n");
}

export function issueEmail(s: Settings, root: string, issue: { subject: string; slug: string; preview?: string | null }, bodyHtml: string, token: string): Email {
  const { number, title } = splitIssue(issue.subject);
  const url = `${root}/newsletter/${issue.slug}`;
  return renderEmail(s, issue.subject, {
    root, art: true, signed: true,
    eyebrow: number ? `${s.newsletterName} · No. ${number}` : s.newsletterName,
    title,
    preview: issue.preview || title,
    body: issueTeaser(bodyHtml, issue.preview),
    button: { text: "Read the full issue →", url },
    note: `About ${Math.max(1, Math.round(toText(bodyHtml).split(/\s+/).length / 220))} min read on the website, with the code samples.`,
    footer: `You get this because you subscribed to ${escapeHtml(s.newsletterName)}. <a href="${root}/newsletter/unsubscribe?token=${token}">Unsubscribe</a>.`,
  });
}

export function contactEmail(s: Settings, root: string, m: { intent: string; name: string; email: string; subject: string; message: string }): Email {
  return renderEmail(s, `[${s.siteName}] ${m.intent ? `${m.intent}: ` : ""}${m.subject}`, {
    root,
    eyebrow: m.intent || "New message",
    title: m.subject,
    preview: `${m.name}: ${m.message.slice(0, 120)}`,
    body: `<p><strong>${escapeHtml(m.name)}</strong><br><a href="mailto:${escapeHtml(m.email)}">${escapeHtml(m.email)}</a></p>
      <blockquote>${escapeHtml(m.message).replace(/\r?\n/g, "<br>")}</blockquote>`,
    note: `Press Reply to answer ${escapeHtml(m.name)} directly.`,
    footer: "Someone used the contact form on your site.",
  });
}

export function testEmail(s: Settings, root: string, service: string): Email {
  return renderEmail(s, `Test email from ${s.siteName}`, {
    root, art: true, signed: true,
    eyebrow: "Test email",
    title: "Your email works",
    preview: `Sent through ${service}.`,
    body: `<p>This test came through <strong>${escapeHtml(service)}</strong>. Confirmation emails, newsletters and contact messages all use this design.</p>`,
    button: { text: "Open the admin", url: `${root}/admin` },
  });
}
