import "server-only";
import { sql } from "./db";
import { getSettings } from "./site";
import { baseUrl, escapeHtml, iso } from "./util";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const xml = (s: unknown) => escapeHtml(s == null ? "" : String(s));

export async function rss(req: Request) {
  const s = await getSettings();
  const root = baseUrl(s.siteUrl, req);
  const posts = await sql<Row>(`select title, slug, excerpt, "publishedAt" from posts where "isPublished" and "publishedAt" <= now() order by "publishedAt" desc limit 30`);
  const items = posts.map((p) => `<item><title>${xml(p.title)}</title><link>${root}/blog/${p.slug}</link><guid>${root}/blog/${p.slug}</guid>`
    + `<pubDate>${new Date(iso(p.publishedAt)!).toUTCString()}</pubDate><description>${xml(p.excerpt)}</description></item>`).join("");
  return new Response(`<?xml version="1.0" encoding="utf-8"?><rss version="2.0"><channel><title>${xml(s.siteName)}</title><link>${root}</link>`
    + `<description>${xml(s.metaDescription)}</description>${items}</channel></rss>`, { headers: { "content-type": "application/rss+xml; charset=utf-8" } });
}

export async function sitemap(req: Request) {
  const s = await getSettings();
  const root = baseUrl(s.siteUrl, req);
  type Entry = [path: string, changed?: unknown];
  const urls: Entry[] = ["/courses", "/newsletter", "/about", "/sponsor", "/resources", "/projects", "/interview", "/contact", "/categories", "/free", "/guides", "/privacy"].map((p) => [p]);
  const [posts, courses, lessons, issues, cats, free, guides] = await Promise.all([
    sql<Row>(`select slug, "categoryId", coalesce("updatedAt", "publishedAt") as changed from posts where "isPublished" and "publishedAt" <= now()`),
    sql<Row>(`select slug from courses where status = 'Active'`),
    sql<Row>(`select c.slug as course, l.slug from lessons l join modules m on m.id = l."moduleId" join courses c on c.id = m."courseId" where l."isPublished" and c.status = 'Active'`),
    sql<Row>(`select slug, "publishedAt" as changed from issues where "isPublished"`),
    sql<Row>(`select id, slug from categories`),
    sql<Row>(`select slug from freebies where "isActive"`),
    sql<Row>(`select slug, "updatedAt" as changed from guides where "isPublished"`),
  ]);
  // The home page, the blog and each topic hub change whenever an article they list does.
  const latest = (rows: Row[]) => rows.map((r) => iso(r.changed)).filter(Boolean).sort().at(-1);
  urls.unshift(["/", latest(posts)], ["/blog", latest(posts)]);
  urls.push(...posts.map((p): Entry => [`/blog/${p.slug}`, p.changed]), ...courses.map((c): Entry => [`/courses/${c.slug}`]),
    ...lessons.map((l): Entry => [`/courses/${l.course}/${l.slug}`]), ...issues.map((i): Entry => [`/newsletter/${i.slug}`, i.changed]),
    ...cats.map((c): Entry => [`/topics/${c.slug}`, latest(posts.filter((p) => p.categoryId === c.id))]), ...free.map((f): Entry => [`/free/${f.slug}`]),
    ...guides.map((g): Entry => [`/guides/${g.slug}`, g.changed]));
  return new Response(`<?xml version="1.0" encoding="utf-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`
    + urls.map(([path, changed]) => `<url><loc>${xml(root + path)}</loc>${changed ? `<lastmod>${iso(changed)!.slice(0, 10)}</lastmod>` : ""}</url>`).join("") + `</urlset>`, { headers: { "content-type": "application/xml; charset=utf-8" } });
}

export async function robots(req: Request) {
  const s = await getSettings();
  return new Response(`User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: ${baseUrl(s.siteUrl, req)}/sitemap.xml\n`, { headers: { "content-type": "text/plain; charset=utf-8" } });
}

/**
 * /llms.txt (llmstxt.org): a plain Markdown map of the site for AI assistants and answer engines.
 * Search engines ignore it; it only lists public pages that are already in the sitemap.
 */
export async function llms(req: Request) {
  const s = await getSettings();
  const root = baseUrl(s.siteUrl, req);
  const [posts, courses, cats] = await Promise.all([
    sql<Row>(`select title, slug, excerpt from posts where "isPublished" and "publishedAt" <= now() order by "publishedAt" desc`),
    sql<Row>(`select title, slug, summary from courses where status = 'Active' order by "sortOrder", id`),
    sql<Row>(`select name, slug, description from categories order by id`),
  ]);
  const line = (title: unknown, path: string, note?: unknown) => `- [${String(title).replace(/[\[\]]/g, "")}](${root}${path})${note ? `: ${String(note).replace(/\s+/g, " ").trim()}` : ""}`;
  const body = [
    `# ${s.siteName}`, "", `> ${String(s.metaDescription ?? "").replace(/\s+/g, " ").trim()}`, "",
    `Written by ${s.authorName}${s.authorTitle ? `, ${s.authorTitle}` : ""}. About the author: ${root}/about`, "",
    "## Topics", ...cats.map((c) => line(c.name, `/topics/${c.slug}`, c.description)), "",
    "## Courses", ...courses.map((c) => line(c.title, `/courses/${c.slug}`, c.summary)), "",
    "## Articles", ...posts.map((p) => line(p.title, `/blog/${p.slug}`, p.excerpt)), "",
    "## More", line("Newsletter", "/newsletter"), line("Free downloads", "/free"), line("Guides (Markdown, free to download)", "/guides"), line(".NET interview questions", "/interview"), line("RSS feed", "/rss.xml"), "",
  ].join("\n");
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
