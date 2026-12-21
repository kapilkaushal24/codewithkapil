import type { Metadata } from "next";
import { collectionLd, crumbsLd, pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import { Fragment } from "react";
import { api, getSite } from "@/lib/api";
import type { PostList } from "@/lib/types";
import { plural } from "@/lib/format";
import { PostCard } from "@/components/Bits";
import { SubscribeForm } from "@/components/SubscribeForm";

type Search = { category?: string; tag?: string; q?: string; page?: string };

function query(sp: Search) {
  const p = new URLSearchParams();
  for (const k of ["category", "tag", "q", "page"] as const) if (sp[k]) p.set(k, sp[k]!);
  return p;
}

async function load(sp: Search) {
  return api<PostList>(`/api/posts?${query(sp)}`);
}

export async function generateMetadata({ searchParams }: PageProps<"/blog">): Promise<Metadata> {
  const sp = (await searchParams) as Search;
  const [{ settings: s }, data] = await Promise.all([getSite(), load(sp)]);
  const page = data.page > 1 ? `?page=${data.page}` : "";
  // A topic has its own hub page, and tag or search results only repeat articles, so those are not listed separately.
  const path = data.current ? `/topics/${data.current.slug}` : `/blog${sp.tag || sp.q ? "" : page}`;
  return pageMeta({
    path, title: data.current ? `${data.current.name} articles` : `.NET, AI and cloud articles${page ? ` (page ${data.page})` : ""}`,
    description: data.current?.description ?? s.blogIntro, index: !(sp.tag || sp.q || (data.current && page)),
    more: `${plural(data.total, "article")} by ${s.authorName}, with code you can use at work.`,
  });
}

export default async function Blog({ searchParams }: PageProps<"/blog">) {
  const sp = (await searchParams) as Search;
  // Each topic has its own hub page, which lists every article in it: send old filter links there (301), so search engines see one address.
  if (sp.category && !sp.tag && !sp.q && /^[a-z0-9-]+$/.test(sp.category)) permanentRedirect(`/topics/${sp.category}`);
  const [{ settings: s }, data] = await Promise.all([getSite(), load(sp)]);
  const current = data.current;
  const pageUrl = (page: number) => {
    const p = query({ ...sp, page: page > 1 ? String(page) : undefined });
    const qs = p.toString();
    return "/blog" + (qs ? `?${qs}` : "");
  };

  const listed = !(sp.tag || sp.q || current); // filtered views are kept out of search results, so they get no markup
  const listPath = data.page > 1 ? `/blog?page=${data.page}` : "/blog";

  return (
    <>
      {listed && <JsonLd items={[
        collectionLd(s, listPath, `${s.siteName} blog`, s.blogIntro, data.items.map((p) => ({ title: p.title, path: `/blog/${p.slug}` }))),
        crumbsLd(s, [["Blog", "/blog"]]),
      ]} />}
      <section className="page-head container">
        <div className="eyebrow">{plural(data.total, "article")}</div>
        {current ? <h1>{current.name}</h1> : <h1>The <span className="serif">blog</span></h1>}
        <p className="lead">{current?.description ?? s.blogIntro}</p>
        <form className="blog-search" method="get" action="/blog">
          {current && <input type="hidden" name="category" value={current.slug} />}
          <input type="search" name="q" defaultValue={sp.q} placeholder="Search articles…" aria-label="Search articles" />
          <button className="btn btn-ghost" type="submit">Search</button>
        </form>
        <div className="filter-row">
          <Link className={`chip ${current ? "chip-soft" : "chip-active"}`} href="/blog">All</Link>
          {data.categories.map((c) => (
            <Link key={c.id} className={`chip ${current?.id === c.id ? "chip-active" : "chip-soft"}`} href={`/topics/${c.slug}`}>{c.name}</Link>
          ))}
        </div>
        {(sp.tag || sp.q) && (
          <p className="muted small">
            Filtered by {sp.tag ? `tag “${sp.tag}” ` : ""}{sp.q ? `search “${sp.q}”` : ""} · <Link href="/blog">clear</Link>
          </p>
        )}
      </section>

      {data.popular.length > 0 && (
        <section className="container section-tight">
          <div className="section-head"><h2>Popular</h2></div>
          <div className="popular">
            {data.popular.map((p) => (
              <Link key={p.id} className="card popular-item" href={`/blog/${p.slug}`}>
                <span className="muted small">{p.category?.name}</span>
                <strong>{p.title}</strong>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="container section-tight">
        {data.items.length === 0 ? (
          <div className="empty card"><h3>No articles found</h3><p className="muted">Try another search or <Link href="/blog">see all articles</Link>.</p></div>
        ) : (
          <div className="grid grid-3">
            {data.items.map((p, i) => (
              <Fragment key={p.id}>
                <PostCard p={p} />
                {i === 2 && s.navNewsletter && data.page === 1 && (
                  <div className="card inline-cta">
                    <div className="eyebrow">{s.newsletterSchedule}</div>
                    <h3>Get {s.newsletterName}</h3>
                    <p className="muted small">{s.newsletterPitch}</p>
                    <SubscribeForm source="blog-list" />
                  </div>
                )}
              </Fragment>
            ))}
          </div>
        )}
        {data.pages > 1 && (
          <nav className="pager" aria-label="Pagination">
            {data.page > 1 && <Link className="btn btn-ghost btn-sm" href={pageUrl(data.page - 1)}>← Newer</Link>}
            <span className="muted small">Page {data.page} of {data.pages}</span>
            {data.page < data.pages && <Link className="btn btn-ghost btn-sm" href={pageUrl(data.page + 1)}>Older →</Link>}
          </nav>
        )}
      </section>
    </>
  );
}
