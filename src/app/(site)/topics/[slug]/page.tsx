import type { Metadata } from "next";
import { collectionLd, crumbsLd, pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import Link from "next/link";
import { api, getSite } from "@/lib/api";
import type { Category, CourseCard as Course, PostCard as Post } from "@/lib/types";
import { plural } from "@/lib/format";
import { CourseCard, PostCard } from "@/components/Bits";

interface TopicPayload {
  category: Category; count: number; start: Post[]; posts: Post[]; courses: Course[];
  series: { name: string; posts: { title: string; slug: string }[] }[];
  tags: { name: string; count: number }[];
  others: { name: string; slug: string; color: string; count: number }[];
}

export async function generateMetadata({ params }: PageProps<"/topics/[slug]">): Promise<Metadata> {
  const d = await api<TopicPayload>(`/api/topics/${(await params).slug}`);
  return pageMeta({
    path: `/topics/${d.category.slug}`, title: `${d.category.name} guides and articles`, description: d.category.description ?? `Everything on ${d.category.name}.`,
    more: `${plural(d.count, "practical article")}${d.courses.length ? ` and ${plural(d.courses.length, "course")}` : ""} for developers.`, index: d.count + d.courses.length > 0,
  });
}

export default async function Topic({ params }: PageProps<"/topics/[slug]">) {
  const { slug } = await params;
  const [{ settings: s }, d] = await Promise.all([getSite(), api<TopicPayload>(`/api/topics/${slug}`)]);
  const c = d.category;
  const startSlugs = new Set(d.start.map((p) => p.slug));
  const rest = d.posts.filter((p) => !startSlugs.has(p.slug));
  return (
    <>
      <JsonLd items={[
        crumbsLd(s, [["Topics", "/categories"], [c.name, `/topics/${c.slug}`]]),
        collectionLd(s, `/topics/${c.slug}`, `${c.name} guides and articles`, c.description, [
          ...d.start, ...rest].map((p) => ({ title: p.title, path: `/blog/${p.slug}` })).concat(d.courses.map((x) => ({ title: x.title, path: `/courses/${x.slug}` })))),
      ]} />
      <section className="page-head container topic-head" style={{ "--chip": c.color } as React.CSSProperties}>
        <div className="eyebrow"><span className="cat-dot" /> Topic hub · {plural(d.count, "article")}{d.courses.length ? ` · ${plural(d.courses.length, "course")}` : ""}{d.series.length ? ` · ${d.series.length} series` : ""}</div>
        <h1>{c.name} <span className="serif">guides</span></h1>
        {c.description && <p className="lead">{c.description}</p>}
        {d.tags.length > 0 && <div className="tags">{d.tags.map((t) => <Link key={t.name} className="chip chip-soft" href={`/blog?tag=${encodeURIComponent(t.name)}`}>#{t.name} <span className="muted">{t.count}</span></Link>)}</div>}
      </section>

      {d.count === 0 && d.courses.length === 0 ? (
        <section className="container section-tight"><div className="card empty"><h3>Nothing here yet</h3><p className="muted">The first {c.name} article is on its way.</p></div></section>
      ) : (
        <>
          {d.start.length > 0 && (
            <section className="container section-tight">
              <div className="section-head"><h2>Start <span className="serif">here</span></h2></div>
              <div className="grid grid-3">{d.start.map((p) => <PostCard key={p.id} p={p} />)}</div>
            </section>
          )}
          {d.courses.length > 0 && (
            <section className="container section">
              <div className="section-head"><h2>Go deeper with a <span className="serif">course</span></h2></div>
              <div className="grid grid-3">{d.courses.map((x) => <CourseCard key={x.id} c={x} />)}</div>
            </section>
          )}
          {d.series.length > 0 && (
            <section className="container section">
              <div className="section-head"><h2>Series</h2></div>
              <div className="grid grid-2">
                {d.series.map((s) => (
                  <div key={s.name} className="card series-box">
                    <div className="eyebrow">Series · {plural(s.posts.length, "part")}</div>
                    <h3>{s.name}</h3>
                    <ol>{s.posts.map((p) => <li key={p.slug}><Link href={`/blog/${p.slug}`}>{p.title}</Link></li>)}</ol>
                  </div>
                ))}
              </div>
            </section>
          )}
          {rest.length > 0 && (
            <section className="container section">
              <div className="section-head"><h2>All {c.name} articles</h2></div>
              <div className="grid grid-3">{rest.map((p) => <PostCard key={p.id} p={p} />)}</div>
            </section>
          )}
        </>
      )}

      {d.others.length > 0 && (
        <section className="container section">
          <div className="section-head"><h2>Other topics</h2></div>
          <div className="tags">{d.others.map((o) => <Link key={o.slug} className="chip chip-soft" href={`/topics/${o.slug}`}>{o.name} <span className="muted">{o.count}</span></Link>)}</div>
        </section>
      )}
    </>
  );
}
