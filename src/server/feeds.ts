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
  const urls: Entry[] = ["/", "/blog", "/courses", "/newsletter", "/about", "/sponsor", "/resources", "/projects", "/interview", "/contact", "/categories", "/free", "/privacy"].map((p) => [p]);
  const [posts, courses, lessons, issues, cats, free] = await Promise.all([
    sql<Row>(`select slug, coalesce("updatedAt", "publishedAt") as changed from posts where "isPublished" and "publishedAt" <= now()`),
    sql<Row>(`select slug from courses where status = 'Active'`),
    sql<Row>(`select c.slug as course, l.slug from lessons l join modules m on m.id = l."moduleId" join courses c on c.id = m."courseId" where l."isPublished" and c.status = 'Active'`),
    sql<Row>(`select slug, "publishedAt" as changed from issues where "isPublished"`),
    sql<Row>(`select slug from categories`),
    sql<Row>(`select slug from freebies where "isActive"`),
  ]);
  urls.push(...posts.map((p): Entry => [`/blog/${p.slug}`, p.changed]), ...courses.map((c): Entry => [`/courses/${c.slug}`]),
    ...lessons.map((l): Entry => [`/courses/${l.course}/${l.slug}`]), ...issues.map((i): Entry => [`/newsletter/${i.slug}`, i.changed]),
    ...cats.map((c): Entry => [`/topics/${c.slug}`]), ...free.map((f): Entry => [`/free/${f.slug}`]));
  return new Response(`<?xml version="1.0" encoding="utf-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`
    + urls.map(([path, changed]) => `<url><loc>${xml(root + path)}</loc>${changed ? `<lastmod>${iso(changed)!.slice(0, 10)}</lastmod>` : ""}</url>`).join("") + `</urlset>`, { headers: { "content-type": "application/xml; charset=utf-8" } });
}

export async function robots(req: Request) {
  const s = await getSettings();
  return new Response(`User-agent: *\nDisallow: /admin\nDisallow: /api/\nSitemap: ${baseUrl(s.siteUrl, req)}/sitemap.xml\n`, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
