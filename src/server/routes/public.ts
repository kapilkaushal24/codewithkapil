import "server-only";
import { one, sql } from "../db";
import { markdownHtml, renderMarkdown } from "../markdown";
import { fillStats, getCounts, getSettings, navLinks } from "../site";
import { csv, embedUrl, lines, notFound, readMinutes } from "../util";
import type { Route } from "../router";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

// ── Shared shapes ──
const POST_SELECT = `select p.*, c.name as "cName", c.slug as "cSlug", c.color as "cColor", c.description as "cDescription"
  from posts p left join categories c on c.id = p."categoryId"`;
const PUBLISHED = `p."isPublished" and p."publishedAt" <= now()`;

const category = (p: Row) => (p.categoryId ? { id: p.categoryId, name: p.cName, slug: p.cSlug, color: p.cColor, description: p.cDescription } : null);
const catDto = (c: Row | null | undefined) => (c ? { id: c.id, name: c.name, slug: c.slug, color: c.color, description: c.description } : null);

const postCard = (p: Row) => ({
  id: p.id, title: p.title, slug: p.slug, excerpt: p.excerpt, coverImage: p.coverImage, publishedAt: p.publishedAt, isFeatured: p.isFeatured,
  readMinutes: p.readMinutes > 0 ? p.readMinutes : readMinutes(p.content), category: category(p),
});

const COURSE_SELECT = `select c.*, (select count(*)::int from lessons l join modules m on m.id = l."moduleId"
  where m."courseId" = c.id and l."isPublished") as "lessonCount" from courses c`;
const courseCard = (c: Row) => ({
  id: c.id, title: c.title, slug: c.slug, summary: c.summary, coverImage: c.coverImage, status: c.status, level: c.level,
  isFree: c.isFree, price: c.price, techTag: c.techTag, hours: c.hours, lessons: c.lessonCount,
});

const faqDto = (f: Row) => ({ id: f.id, question: f.question, answerHtml: markdownHtml(f.answer) });
const testimonialDto = (t: Row) => ({ id: t.id, name: t.name, role: t.role, quote: t.quote, avatar: t.avatar });
const toolDto = (t: Row) => ({ id: t.id, name: t.name, description: t.description, url: t.url, category: t.category, icon: t.icon });
const faqs = (page: string, extra = "", params: unknown[] = []) =>
  sql(`select * from faqs where page = $1 ${extra} order by "sortOrder"`, [page, ...params]);

async function loadCourse(slug: string) {
  const c = await one<Row>(`select * from courses where slug = $1`, [slug]);
  if (!c) return null;
  const modules = await sql<Row>(`select * from modules where "courseId" = $1 order by "sortOrder", id`, [c.id]);
  const lessons = modules.length
    ? await sql<Row>(`select id, "moduleId", title, slug, summary, content, "videoUrl", "durationMinutes", "isPublished", "sortOrder"
        from lessons where "moduleId" = any($1::int[]) order by "sortOrder", id`, [modules.map((m) => m.id)])
    : [];
  return { ...c, modules: modules.map((m) => ({ ...m, lessons: lessons.filter((l) => l.moduleId === m.id) })) } as Row & { modules: (Row & { lessons: Row[] })[] };
}

export const publicRoutes: Route[] = [
  // ── Site shell: settings (without secrets), menus and live counters ──
  ["GET", "/api/site", {}, async () => {
    const s = await getSettings();
    const settings = Object.fromEntries(Object.entries(s).filter(([k]) => !k.startsWith("smtp") && k !== "notifyOnContact"));
    return { settings, navLinks: await navLinks(), counts: await getCounts(), stats: await fillStats(s.homeStats) };
  }],

  // ── Home ──
  ["GET", "/api/home", {}, async () => {
    const s = await getSettings();
    const spotlight = s.showSpotlight ? await one<Row>(`${POST_SELECT} where ${PUBLISHED} order by p."isFeatured" desc, p."publishedAt" desc limit 1`) : null;
    const [recent, courses, tools, testimonials] = await Promise.all([
      sql<Row>(`${POST_SELECT} where ${PUBLISHED} and p.id <> $1 order by p."publishedAt" desc limit $2`, [spotlight?.id ?? 0, Math.max(1, s.homePostCount)]),
      sql<Row>(`${COURSE_SELECT} where c.status <> 'Draft' order by case c.status when 'Active' then 1 else 2 end, c."sortOrder" limit 3`),
      sql<Row>(`select * from tools where "isActive" and "isFeatured" order by "sortOrder" limit 6`),
      sql<Row>(`select * from testimonials where "isActive" order by "sortOrder" limit 6`),
    ]);
    return {
      spotlight: spotlight ? postCard(spotlight) : null, recent: recent.map(postCard), courses: courses.map(courseCard),
      tools: tools.map(toolDto), testimonials: testimonials.map(testimonialDto),
    };
  }],

  // ── Blog list ──
  ["GET", "/api/posts", {}, async ({ query }) => {
    const s = await getSettings();
    const categories = await sql<Row>(`select * from categories order by "sortOrder", name`);
    const current = categories.find((c) => c.slug === query.get("category"));
    const tag = query.get("tag")?.trim().toLowerCase();
    const text = query.get("q")?.trim().toLowerCase();
    const where = [PUBLISHED];
    const params: unknown[] = [];
    if (current) { params.push(current.id); where.push(`p."categoryId" = $${params.length}`); }
    if (tag) { params.push(`%${tag}%`); where.push(`lower(coalesce(p.tags, '')) like $${params.length}`); }
    if (text) {
      params.push(`%${text}%`);
      where.push(`(lower(p.title) like $${params.length} or lower(coalesce(p.excerpt, '')) like $${params.length} or lower(p.content) like $${params.length})`);
    }
    const w = where.join(" and ");
    const total = Number((await one<Row>(`select count(*)::int as n from posts p where ${w}`, params))!.n);
    const size = Math.max(3, s.postsPerPage);
    const pages = Math.max(1, Math.ceil(total / size));
    const page = Math.min(Math.max(Number(query.get("page")) || 1, 1), pages);
    const items = await sql<Row>(`${POST_SELECT} where ${w} order by p."publishedAt" desc limit ${size} offset ${(page - 1) * size}`, params);
    const filtered = !!(current || tag || text);
    const popular = !filtered && page === 1 ? await sql<Row>(`${POST_SELECT} where ${PUBLISHED} and p."isPopular" order by p.views desc limit 4`) : [];
    return {
      items: items.map(postCard), total, page, pages, current: catDto(current), categories: categories.map(catDto), popular: popular.map(postCard),
    };
  }],

  // ── Article ──
  ["GET", "/api/posts/:slug", {}, async ({ params, session }) => {
    const post = await one<Row>(`${POST_SELECT} where p.slug = $1`, [params.slug]);
    const admin = !!session;
    if (!post || ((!post.isPublished || new Date(post.publishedAt) > new Date()) && !admin)) throw notFound();
    if (!admin) await sql(`update posts set views = views + 1 where id = $1`, [post.id]);

    const body = renderMarkdown(post.content);
    const related = await sql<Row>(`${POST_SELECT} where ${PUBLISHED} and p.id <> $1
      order by (p."categoryId" is not distinct from $2) desc, p."publishedAt" desc limit 3`, [post.id, post.categoryId]);
    let series: Row[] = [];
    let prev: Row | null = null, next: Row | null = null;
    if (post.series?.trim()) {
      series = await sql<Row>(`select id, title, slug from posts where "isPublished" and series = $1 order by "publishedAt"`, [post.series]);
      const i = series.findIndex((p) => p.id === post.id);
      prev = i > 0 ? series[i - 1] : null;
      next = i >= 0 && i < series.length - 1 ? series[i + 1] : null;
    }
    const link = (p: Row | null) => (p ? { title: p.title, slug: p.slug } : null);
    return {
      id: post.id, title: post.title, slug: post.slug, excerpt: post.excerpt, coverImage: post.coverImage, publishedAt: post.publishedAt,
      updatedAt: post.updatedAt, isPublished: post.isPublished, seoTitle: post.seoTitle, seoDescription: post.seoDescription, series: post.series,
      tags: csv(post.tags), readMinutes: post.readMinutes > 0 ? post.readMinutes : readMinutes(post.content), category: category(post),
      html: body.html, toc: body.toc,
      seriesPosts: series.length > 1 ? series : [], prev: link(prev), next: link(next), related: related.map(postCard),
    };
  }],

  // ── Categories & tags ──
  ["GET", "/api/categories", {}, async () => {
    const categories = await sql<Row>(`select c.id, c.name, c.slug, c.description, c.color,
      (select count(*)::int from posts p where p."categoryId" = c.id and p."isPublished") as count from categories c order by c."sortOrder"`);
    const counts = new Map<string, { name: string; count: number }>();
    for (const r of await sql<Row>(`select tags from posts where "isPublished" and tags is not null`)) {
      for (const t of csv(r.tags)) {
        const k = t.toLowerCase();
        const e = counts.get(k) ?? { name: t, count: 0 };
        e.count++;
        counts.set(k, e);
      }
    }
    const tags = [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 40);
    return { categories, tags };
  }],

  // ── Courses ──
  ["GET", "/api/courses", {}, async () => {
    const courses = await sql<Row>(`${COURSE_SELECT} where c.status <> 'Draft' order by c."sortOrder"`);
    const active = courses.filter((c) => c.status === "Active");
    return {
      active: active.map(courseCard), soon: courses.filter((c) => c.status === "ComingSoon").map(courseCard),
      lessons: active.reduce((n, c) => n + c.lessonCount, 0), allFree: active.every((c) => c.isFree),
      faqs: (await faqs("Courses", `and "courseId" is null`)).map(faqDto),
    };
  }],

  ["GET", "/api/courses/:slug", {}, async ({ params, session }) => {
    const c = await loadCourse(params.slug);
    if (!c || (c.status === "Draft" && !session)) throw notFound();
    const [courseFaqs, testimonials, others] = await Promise.all([
      faqs("Courses", `and ("courseId" = $2 or "courseId" is null)`, [c.id]),
      sql<Row>(`select * from testimonials where "isActive" and "courseId" = $1 order by "sortOrder"`, [c.id]),
      sql<Row>(`${COURSE_SELECT} where c.id <> $1 and c.status = 'Active' order by c."sortOrder" limit 2`, [c.id]),
    ]);
    return {
      id: c.id, title: c.title, slug: c.slug, summary: c.summary, coverImage: c.coverImage, status: c.status, level: c.level, isFree: c.isFree,
      price: c.price, enrollUrl: c.enrollUrl, hours: c.hours, sourceCodeUrl: c.sourceCodeUrl, techTag: c.techTag,
      descriptionHtml: c.description?.trim() ? markdownHtml(c.description) : null,
      outcomes: lines(c.outcomes), prerequisites: lines(c.prerequisites),
      modules: c.modules.map((m) => ({
        id: m.id, title: m.title, description: m.description,
        lessons: m.lessons.map((l) => ({ id: l.id, title: l.title, slug: l.slug, durationMinutes: l.durationMinutes, isPublished: l.isPublished })),
      })),
      faqs: courseFaqs.map(faqDto), testimonials: testimonials.map(testimonialDto), others: others.map(courseCard),
    };
  }],

  ["GET", "/api/courses/:slug/lessons/:lesson", {}, async ({ params, session }) => {
    const admin = !!session;
    const c = await loadCourse(params.slug);
    if (!c || (c.status === "Draft" && !admin)) throw notFound();
    const all = c.modules.flatMap((m) => m.lessons).filter((l) => l.isPublished || admin);
    const idx = all.findIndex((l) => l.slug === params.lesson);
    if (idx < 0) throw notFound();
    const l = all[idx];
    const link = (x?: Row) => (x ? { title: x.title, slug: x.slug } : null);
    return {
      course: {
        title: c.title, slug: c.slug, summary: c.summary,
        modules: c.modules.map((m) => ({
          id: m.id, title: m.title,
          lessons: m.lessons.map((x) => ({ id: x.id, title: x.title, slug: x.slug, isPublished: x.isPublished, durationMinutes: x.durationMinutes })),
        })),
      },
      lesson: { id: l.id, title: l.title, slug: l.slug, summary: l.summary, videoUrl: l.videoUrl, durationMinutes: l.durationMinutes, html: markdownHtml(l.content), embedUrl: embedUrl(l.videoUrl) },
      index: idx, total: all.length, publishedTotal: all.filter((x) => x.isPublished).length,
      prev: link(all[idx - 1]), next: link(all[idx + 1]), isAdmin: admin,
    };
  }],

  // ── Newsletter ──
  ["GET", "/api/newsletter", {}, async () => ({
    issues: await sql(`select id, subject, slug, preview, "publishedAt" from issues where "isPublished" order by "publishedAt" desc`),
    faqs: (await faqs("Newsletter")).map(faqDto),
  })],

  ["GET", "/api/newsletter/:slug", {}, async ({ params, session }) => {
    const i = await one<Row>(`select * from issues where slug = $1`, [params.slug]);
    if (!i || (!i.isPublished && !session)) throw notFound();
    return { id: i.id, subject: i.subject, slug: i.slug, preview: i.preview, publishedAt: i.publishedAt, html: markdownHtml(i.content) };
  }],

  // ── Sponsor, about, resources ──
  ["GET", "/api/sponsor", {}, async () => {
    const s = await getSettings();
    const packages = await sql<Row>(`select * from sponsor_packages where "isActive" order by "sortOrder"`);
    return {
      introHtml: markdownHtml(s.sponsorIntro as string), metrics: await fillStats(s.sponsorMetrics, false),
      steps: lines(s.sponsorSteps as string), logos: lines(s.sponsorLogos as string),
      packages: packages.map((p) => ({ id: p.id, name: p.name, price: p.price, description: p.description, features: lines(p.features), highlight: p.highlight })),
      faqs: (await faqs("Sponsor")).map(faqDto),
    };
  }],

  ["GET", "/api/about", {}, async () => {
    const s = await getSettings();
    const cats = await sql<Row>(`select name, slug from categories`);
    return {
      html: markdownHtml(s.aboutContent as string), stats: await fillStats(s.homeStats),
      topics: csv(s.aboutTopics as string).map((t) => {
        const cat = cats.find((c) => c.name.toLowerCase() === t.toLowerCase());
        return { name: t, url: cat ? `/blog?category=${cat.slug}` : `/blog?q=${encodeURIComponent(t)}` };
      }),
      faqs: (await faqs("About")).map(faqDto),
    };
  }],

  ["GET", "/api/resources", {}, async () => {
    const tools = await sql<Row>(`select * from tools where "isActive" order by "sortOrder"`);
    const groups: { name: string; items: ReturnType<typeof toolDto>[] }[] = [];
    for (const t of tools) {
      let g = groups.find((x) => x.name === t.category);
      if (!g) groups.push((g = { name: t.category, items: [] }));
      g.items.push(toolDto(t));
    }
    return groups;
  }],

  // ── Search (Ctrl+K) ──
  ["GET", "/api/search", {}, async ({ query }) => {
    const term = query.get("q")?.trim().toLowerCase() ?? "";
    if (term.length < 2) return [];
    const like = `%${term}%`;
    const [posts, courses, lessons] = await Promise.all([
      sql<Row>(`${POST_SELECT} where ${PUBLISHED} and (lower(p.title) like $1 or lower(coalesce(p.tags, '')) like $1 or lower(coalesce(p.excerpt, '')) like $1)
        order by p."publishedAt" desc limit 8`, [like]),
      sql<Row>(`select title, slug, level from courses where status <> 'Draft' and (lower(title) like $1 or lower(coalesce(summary, '')) like $1) limit 4`, [like]),
      sql<Row>(`select l.title, l.slug, c.slug as "courseSlug", c.title as "courseTitle" from lessons l join modules m on m.id = l."moduleId"
        join courses c on c.id = m."courseId" where l."isPublished" and c.status <> 'Draft' and lower(l.title) like $1 limit 5`, [like]),
    ]);
    return [
      ...posts.map((p) => ({ type: "Article", title: p.title, url: `/blog/${p.slug}`, meta: p.cName ?? "" })),
      ...courses.map((c) => ({ type: "Course", title: c.title, url: `/courses/${c.slug}`, meta: c.level })),
      ...lessons.map((l) => ({ type: "Lesson", title: l.title, url: `/courses/${l.courseSlug}/${l.slug}`, meta: l.courseTitle })),
    ];
  }],
];
