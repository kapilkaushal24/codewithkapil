import type { Metadata } from "next";
import { absolute, crumbsLd, pageMeta, personLd, shareImage } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { img } from "@/lib/img";
import Link from "next/link";
import { after } from "next/server";
import { cache } from "react";
import { api, getSite, isAdmin } from "@/lib/api";
import { countView } from "@/server/routes/public";
import type { Freebie, PostDetail } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { AuthorBox, CtaCompact, FreebieCta, PostCard } from "@/components/Bits";
import { ShareLinks } from "@/components/Client";
import { SubscribeForm } from "@/components/SubscribeForm";

// One API call per request, shared by the metadata and the page.
const getPost = cache((slug: string) => api<PostDetail>(`/api/posts/${encodeURIComponent(slug)}`));

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">): Promise<Metadata> {
  const p = await getPost((await params).slug);
  return pageMeta({
    path: `/blog/${p.slug}`, title: p.seoTitle || p.title, description: p.seoDescription || p.excerpt, image: p.coverImage,
    article: { published: p.publishedAt, modified: p.updatedAt, tags: p.tags },
  });
}

export default async function Article({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const [{ settings: s }, p, freebies] = await Promise.all([getSite(), getPost(slug), api<Freebie[]>("/api/free")]);
  // counted once the page is sent, so the reader doesn't wait for it
  if (!(await isAdmin())) after(() => countView(p.id));
  const freebie = freebies.find((f) => f.featured);
  const updated = p.updatedAt && p.updatedAt.slice(0, 10) > p.publishedAt.slice(0, 10);
  const ld = {
    "@type": "BlogPosting", headline: p.title, description: p.seoDescription || p.excerpt || undefined, inLanguage: "en",
    datePublished: p.publishedAt, dateModified: p.updatedAt ?? p.publishedAt,
    mainEntityOfPage: absolute(s, `/blog/${p.slug}`), url: absolute(s, `/blog/${p.slug}`),
    image: p.coverImage ? [absolute(s, shareImage(p.coverImage))] : undefined,
    author: personLd(s), publisher: { "@id": absolute(s, "/about#person") },
    articleSection: p.category?.name, keywords: p.tags.length ? p.tags.join(", ") : undefined, isPartOf: { "@id": absolute(s, "/#website") },
  };

  return (
    <>
      <JsonLd items={[ld, crumbsLd(s, [["Blog", "/blog"], ...(p.category ? [[p.category.name, `/topics/${p.category.slug}`] as [string, string]] : []), [p.title, `/blog/${p.slug}`]])]} />
      <div className="progress" aria-hidden="true"><span id="read-progress" /></div>
      <article className="container article">
        <header className="article-head">
          <nav className="crumbs small">
            <Link href="/blog">Blog</Link>
            {p.category && <><span>/</span><Link href={`/topics/${p.category.slug}`}>{p.category.name}</Link></>}
          </nav>
          {!p.isPublished && <div className="chip chip-soft">Draft — only visible to you</div>}
          <h1>{p.title}</h1>
          {p.excerpt && <p className="lead">{p.excerpt}</p>}
          <div className="meta">
            {s.authorPhoto && <img className="avatar" src={img(s.authorPhoto, 96)} alt="" />}
            <span>{s.authorName}</span><span>·</span>
            <span>{formatDate(p.publishedAt)}</span>
            {updated && <span>· Updated {formatDate(p.updatedAt)}</span>}
            <span>·</span><span>{p.readMinutes} min read</span>
          </div>
          {p.coverImage && <img className="article-cover" src={img(p.coverImage, 1400)} alt={p.title} width={1600} height={1000} fetchPriority="high" />}
        </header>

        <div className="article-grid">
          <div className="article-main">
            {p.seriesPosts.length > 1 && (
              <div className="card series-box">
                <div className="eyebrow">Series · {p.series}</div>
                <ol>
                  {p.seriesPosts.map((x) => (
                    <li key={x.id} className={x.id === p.id ? "current" : undefined}><Link href={`/blog/${x.slug}`}>{x.title}</Link></li>
                  ))}
                </ol>
              </div>
            )}
            {s.articleSponsorOn && (s.articleSponsorName ? (
              <a className="sponsor-slot card" href={s.articleSponsorUrl ?? "#"} target="_blank" rel="sponsored noopener">
                {s.articleSponsorLogo && <img src={s.articleSponsorLogo} alt="" />}
                <div><span className="eyebrow">Sponsored by {s.articleSponsorName}</span><p>{s.articleSponsorText}</p></div>
                <span className="ext" aria-hidden="true">↗</span>
              </a>
            ) : s.navSponsor && (
              <Link className="sponsor-slot card is-house" href="/sponsor">
                <div><span className="eyebrow">Your product here</span><p>Reach .NET developers who read every week. See the sponsorship options.</p></div>
                <span className="ext" aria-hidden="true">→</span>
              </Link>
            ))}
            <div className="prose" id="article-body" dangerouslySetInnerHTML={{ __html: p.html }} />

            {p.tags.length > 0 && (
              <div className="tags">{p.tags.map((t) => <Link key={t} className="chip chip-soft" href={`/blog?tag=${encodeURIComponent(t)}`}>#{t}</Link>)}</div>
            )}

            <ShareLinks path={`/blog/${p.slug}`} title={p.title} tipJar={s.tipJarUrl} />

            {(p.prev || p.next) && (
              <nav className="prev-next">
                {p.prev ? <Link className="card" href={`/blog/${p.prev.slug}`}><span className="muted small">← Previous</span><strong>{p.prev.title}</strong></Link> : <span />}
                {p.next && <Link className="card right" href={`/blog/${p.next.slug}`}><span className="muted small">Next →</span><strong>{p.next.title}</strong></Link>}
              </nav>
            )}

            {s.discussionUrl && (
              <div className="card discuss"><strong>What&apos;s your take?</strong> <span className="muted">Questions and ideas are welcome in the</span> <a href={s.discussionUrl} target="_blank" rel="noopener">discussion board →</a></div>
            )}

            <AuthorBox s={s} />

            {s.navNewsletter && (freebie
              ? <FreebieCta f={freebie} source="post-download" compact />
              : <CtaCompact title="Enjoyed this? Get one like it every week." text={s.newsletterPitch} source={`post-${p.slug}`} />)}
          </div>
          <aside className="article-side">
            {p.toc.length > 1 && (
              <nav className="toc card" aria-label="On this page">
                <div className="eyebrow">On this page</div>
                {p.toc.map((t) => <a key={t.id} className={`toc-l${t.level}`} href={`#${t.id}`}>{t.text}</a>)}
              </nav>
            )}
            {s.navNewsletter && (
              <div className="card side-sub">
                <strong>{s.newsletterName}</strong>
                <p className="muted small">{s.newsletterSchedule} · free</p>
                <SubscribeForm source="post-side" />
              </div>
            )}
          </aside>
        </div>

        {p.related.length > 0 && (
          <section className="section">
            <div className="section-head"><h2>Read <span className="serif">next</span></h2></div>
            <div className="grid grid-3">{p.related.map((r) => <PostCard key={r.id} p={r} />)}</div>
          </section>
        )}
      </article>
    </>
  );
}
