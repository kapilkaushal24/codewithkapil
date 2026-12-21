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
/**
 * A lesson's quick check. Two ways of writing it both work:
 * - the admin way: "Q:" starts a question, "-" an answer, "* " the right answer, ">" the explanation;
 * - the course-draft way: "1. **Question?**", answers "- A. text" with ✅ after the right one,
 *   and the explanation as an italic line "*Like a menu...*".
 */
export function quickCheck(s?: string | null) {
  const items: { question: string; options: string[]; correct: number; explain: string }[] = [];
  const RIGHT = /\s*(✅|✔️?|☑️?|\(correct\))\s*$/iu;
  const clean = (x: string) => x.replace(/^\*\*(.*)\*\*$/, "$1").replace(/^[A-Ha-h][.)]\s+/, "").trim();
  for (const line of lines(s)) {
    const item = items[items.length - 1];
    if (/^#/.test(line)) continue;
    const q = /^(?:q:|q\d+[.:)]|\d+[.)])\s*(.+)$/i.exec(line);
    if (q) {
      items.push({ question: clean(q[1]), options: [], correct: -1, explain: "" });
      continue;
    }
    if (!item) continue;
    if (/^[*_](?![*_\s]).*[*_]$/.test(line) && line.length > 2) { item.explain = `${item.explain} ${line.slice(1, -1).trim()}`.trim(); continue; }
    if (line[0] === ">") { item.explain = `${item.explain} ${line.slice(1).trim()}`.trim(); continue; }
    const opt = /^([-*+•])\s+(.+)$/.exec(line);
    if (!opt) continue;
    let text = opt[2].trim();
    const right = opt[1] === "*" || RIGHT.test(text);
    text = clean(text.replace(RIGHT, ""));
    if (right) item.correct = item.options.length;
    item.options.push(text);
  }
  return items.filter((q) => q.question && q.options.length > 1 && q.correct >= 0);
}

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
  const v = siteUrl?.trim().replace(/\/+$/, "");
  if (v) return /^https?:\/\//i.test(v) ? v : `https://${v}`;
  if (req) return new URL(req.url).origin;
  if (process.env.URL) return process.env.URL.replace(/\/+$/, ""); // Netlify sets URL to the site's main address
  return "http://localhost:3000";
}
