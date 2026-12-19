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
  const urls = ["/", "/blog", "/courses", "/newsletter", "/about", "/sponsor", "/resources", "/projects", "/interview", "/contact", "/categories", "/free"];
  const [posts, courses, lessons, issues, cats, free] = await Promise.all([
    sql<Row>(`select slug from posts where "isPublished"`),
    sql<Row>(`select slug from courses where status <> 'Draft'`),
    sql<Row>(`select c.slug as course, l.slug from lessons l join modules m on m.id = l."moduleId" join courses c on c.id = m."courseId" where l."isPublished" and c.status <> 'Draft'`),
    sql<Row>(`select slug from issues where "isPublished"`),
    sql<Row>(`select slug from categories`),
    sql<Row>(`select slug from freebies where "isActive"`),
  ]);
  urls.push(...posts.map((p) => `/blog/${p.slug}`), ...courses.map((c) => `/courses/${c.slug}`),
    ...lessons.map((l) => `/courses/${l.course}/${l.slug}`), ...issues.map((i) => `/newsletter/${i.slug}`),
    ...cats.map((c) => `/topics/${c.slug}`), ...free.map((f) => `/free/${f.slug}`));
  return new Response(`<?xml version="1.0" encoding="utf-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`
    + urls.map((u) => `<url><loc>${xml(root + u)}</loc></url>`).join("") + `</urlset>`, { headers: { "content-type": "application/xml; charset=utf-8" } });
}

export async function robots(req: Request) {
  const s = await getSettings();
  return new Response(`User-agent: *\nDisallow: /admin\nSitemap: ${baseUrl(s.siteUrl, req)}/sitemap.xml\n`, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
