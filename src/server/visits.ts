import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { sql } from "./db";

/**
 * Visitor numbers without cookies or an outside service.
 * A visitor is a one-way code made from their address, their browser and a random value that is thrown away the next day,
 * so the same person cannot be followed from one day to another and the address itself is never saved.
 */

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const BOT = /bot|crawl|spider|slurp|preview|headless|lighthouse|monitor|facebookexternalhit|whatsapp|curl|wget|python|axios|node-fetch/i;
const KEEP_DAYS = 400;

const SOURCES: [RegExp, string][] = [
  [/(^|\.)google\./, "Google"], [/(^|\.)bing\.com$/, "Bing"], [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "LinkedIn"], [/(^|\.)(x\.com|twitter\.com|t\.co)$/, "X"], [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"], [/(^|\.)github\.com$/, "GitHub"], [/(^|\.)topmate\.io$/, "Topmate"],
  [/(^|\.)(facebook\.com|fb\.com)$/, "Facebook"], [/(^|\.)reddit\.com$/, "Reddit"],
  [/(^|\.)(chatgpt\.com|openai\.com)$/, "ChatGPT"], [/(^|\.)claude\.ai$/, "Claude"], [/(^|\.)perplexity\.ai$/, "Perplexity"],
];

/** "LinkedIn" for a linkedin.com referrer or ?utm_source=linkedin; the plain host for anything else; "" when unknown. */
function sourceOf(referrer: string, utm: string, ownHost: string) {
  const tag = utm.trim().toLowerCase().replace(/[^\w.-]/g, "").slice(0, 40);
  if (tag) return SOURCES.find(([, name]) => name.toLowerCase() === tag)?.[1] ?? tag;
  let host = "";
  try { host = new URL(referrer).hostname.toLowerCase(); } catch { return ""; }
  if (!host || host === ownHost) return "";
  return SOURCES.find(([re]) => re.test(host))?.[1] ?? host.replace(/^www\./, "").slice(0, 80);
}

async function saltFor(day: string) {
  const found = await sql<Row>(`select salt from visit_salts where day = $1`, [day]);
  if (found[0]) return String(found[0].salt);
  await sql(`insert into visit_salts (day, salt) values ($1, $2) on conflict do nothing`, [day, randomBytes(16).toString("hex")]);
  // once a day: drop the old random values and very old visits
  await sql(`delete from visit_salts where day < $1::date`, [day]);
  await sql(`delete from page_views where day < $1::date - ${KEEP_DAYS}`, [day]);
  return String((await sql<Row>(`select salt from visit_salts where day = $1`, [day]))[0].salt);
}

export async function recordVisit(headers: Headers, ip: string, body: { path?: unknown; referrer?: unknown; utm?: unknown }) {
  const ua = headers.get("user-agent") ?? "";
  if (!ua || BOT.test(ua)) return;
  const path = typeof body.path === "string" ? body.path.split(/[?#]/)[0].slice(0, 200) : "";
  if (!/^\/[\w\-./%]*$/.test(path) || /^\/(admin|api)(\/|$)/.test(path)) return;
  const text = (v: unknown) => (typeof v === "string" ? v.slice(0, 500) : "");
  const day = new Date().toISOString().slice(0, 10);
  const visitor = createHash("sha256").update(`${await saltFor(day)}|${ip}|${ua}`).digest("base64url").slice(0, 16);
  const source = sourceOf(text(body.referrer), text(body.utm), (headers.get("host") ?? "").split(":")[0]);
  const device = /ipad|tablet/i.test(ua) ? "Tablet" : /mobi|android|iphone/i.test(ua) ? "Phone" : "Computer";
  // at most 40 pages a minute per visitor, so a script cannot fill the table
  await sql(`insert into page_views (day, path, visitor, source, device)
    select $1::date, $2, $3, $4, $5 where (select count(*) from page_views where visitor = $3 and at > now() - interval '1 minute') < 40`,
    [day, path.length > 1 ? path.replace(/\/+$/, "") : "/", visitor, source, device]);
}

export async function visitReport(days: number) {
  const today = new Date(new Date().toISOString().slice(0, 10));
  const at = (back: number) => new Date(today.getTime() - back * 864e5).toISOString().slice(0, 10);
  const from = at(days - 1);
  const [perDay, before, pages, sources, devices] = await Promise.all([
    sql<Row>(`select to_char(day, 'YYYY-MM-DD') as day, count(*)::int as views, count(distinct visitor)::int as visitors from page_views where day >= $1::date group by 1`, [from]),
    sql<Row>(`select count(*)::int as views, count(distinct visitor)::int as visitors from page_views where day >= $1::date and day < $2::date`, [at(days * 2 - 1), from]),
    sql<Row>(`select path, count(*)::int as views, count(distinct visitor)::int as visitors from page_views where day >= $1::date group by 1 order by 3 desc, 2 desc, 1 limit 15`, [from]),
    // where a visitor came from that day; visitors without any known source count as direct
    sql<Row>(`select source as name, count(*)::int as visitors from (select visitor, coalesce((array_agg(source order by at) filter (where source <> ''))[1], '') as source
      from page_views where day >= $1::date group by visitor) v group by 1 order by 2 desc, 1 limit 12`, [from]),
    sql<Row>(`select device as name, count(distinct visitor)::int as visitors from page_views where day >= $1::date group by 1 order by 2 desc`, [from]),
  ]);
  const daily = Array.from({ length: days }, (_, i) => {
    const day = at(days - 1 - i);
    const r = perDay.find((x) => x.day === day);
    return { day, views: Number(r?.views ?? 0), visitors: Number(r?.visitors ?? 0) };
  });
  return {
    days, daily, pages, devices,
    sources: sources.map((s) => ({ ...s, name: s.name || "Direct or unknown" })),
    views: daily.reduce((t, d) => t + d.views, 0), visitors: daily.reduce((t, d) => t + d.visitors, 0),
    before: { views: Number(before[0].views), visitors: Number(before[0].visitors) },
  };
}
