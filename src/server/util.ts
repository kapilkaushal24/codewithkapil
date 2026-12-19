import "server-only";

export class HttpError extends Error {
  constructor(public status: number, public body: unknown = null) {
    super(`HTTP ${status}`);
  }
}

export const notFound = () => new HttpError(404, { error: "Not found." });
export const badRequest = (body: unknown) => new HttpError(400, body);

export function slugify(text: string) {
  let s = text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/c#/g, "csharp").replace(/\.net/g, "dotnet");
  s = s.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return s.length > 80 ? s.slice(0, 80).replace(/-+$/, "") : s;
}

export const lines = (s?: string | null) => (s ?? "").split("\n").map((x) => x.trim()).filter(Boolean);
export const csv = (s?: string | null) => (s ?? "").split(",").map((x) => x.trim()).filter(Boolean);
export const pairs = (s?: string | null) =>
  lines(s).map((l) => {
    const i = l.indexOf("|");
    return i < 0 ? { value: l, label: "" } : { value: l.slice(0, i).trim(), label: l.slice(i + 1).trim() };
  });

export const readMinutes = (text?: string | null) => Math.max(1, Math.round((text ?? "").split(/\s+/).filter(Boolean).length / 220));

export function escapeHtml(s?: string | null) {
  return (s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) && s.length <= 254;

/** Turns a YouTube or Vimeo page link into an embeddable URL. */
export function embedUrl(url?: string | null) {
  if (!url) return null;
  const yt = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/.exec(url);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const vm = /vimeo\.com\/(?:video\/)?(\d+)/.exec(url);
  if (vm) return `https://player.vimeo.com/video/${vm[1]}`;
  return null;
}

/** Dates go to the browser as ISO strings, whatever the database driver returned. */
export const iso = (v: unknown) => (v == null ? null : v instanceof Date ? v.toISOString() : new Date(String(v)).toISOString());

/** Public site root for links in emails and feeds: the configured Site URL, or the address of the current request. */
export function baseUrl(siteUrl: string | null | undefined, req?: Request) {
  if (siteUrl && siteUrl.trim() && !siteUrl.includes("localhost:5001")) return siteUrl.trim().replace(/\/+$/, "");
  if (req) return new URL(req.url).origin;
  if (process.env.URL) return process.env.URL.replace(/\/+$/, ""); // Netlify sets URL to the site's main address
  return "http://localhost:3000";
}
