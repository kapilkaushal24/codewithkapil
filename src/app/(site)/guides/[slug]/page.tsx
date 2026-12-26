import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { absolute, crumbsLd, pageMeta, personLd, shareImage } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { img } from "@/lib/img";
import { api, getSite } from "@/lib/api";
import type { GuideDetail } from "@/lib/types";
import { formatDate, number } from "@/lib/format";
import { CopyButton } from "@/components/Client";
import { downloadUrl, FileBadge, GuideTile } from "@/components/Guides";

const getGuide = cache((slug: string) => api<GuideDetail>(`/api/guides/${encodeURIComponent(slug)}`));

export async function generateMetadata({ params }: PageProps<"/guides/[slug]">): Promise<Metadata> {
  const g = await getGuide((await params).slug);
  return pageMeta({ path: `/guides/${g.slug}`, title: g.title, description: g.summary || g.useCases.join(". "), image: g.coverImage, index: g.isPublished });
}

export default async function Guide({ params }: PageProps<"/guides/[slug]">) {
  const { slug } = await params;
  const [{ settings: s }, g] = await Promise.all([getSite(), getGuide(slug)]);
  // The page already shows the title, so the file's own "# Title" line is not repeated
  const html = g.html.replace(/^\s*<h1[^>]*>[\s\S]*?<\/h1>\s*/i, "");
  const toc = g.toc.filter((t) => t.level > 1);
  const file = `${g.slug}.md`;
  const ld = {
    "@type": "TechArticle", headline: g.title, description: g.summary || undefined, inLanguage: "en",
    dateModified: g.updatedAt ?? undefined, url: absolute(s, `/guides/${g.slug}`), author: personLd(s), publisher: { "@id": absolute(s, "/about#person") },
    image: g.coverImage ? [absolute(s, shareImage(g.coverImage))] : undefined,
    keywords: g.tags.length ? g.tags.join(", ") : undefined, isAccessibleForFree: true,
    encoding: { "@type": "MediaObject", encodingFormat: "text/markdown", contentUrl: absolute(s, downloadUrl(g.slug)) },
  };
  const getIt = (
    <div className="guide-get">
      <a className="btn btn-primary" href={downloadUrl(g.slug)} download={file}>Download the guide (.md)</a>
      <CopyButton text={g.content} label="Copy the Markdown" className="btn btn-ghost" />
    </div>
  );

  return (
    <>
      <JsonLd items={[ld, crumbsLd(s, [["Guides", "/guides"], [g.title, `/guides/${g.slug}`]])]} />
      <div className="progress" aria-hidden="true"><span id="read-progress" /></div>
      <article className="container article">
        <header className="article-head">
          <nav className="crumbs small"><Link href="/guides">Guides</Link></nav>
          {!g.isPublished && <div className="chip chip-soft">Draft — only visible to you</div>}
          <h1>{g.title}</h1>
          {g.summary && <p className="lead">{g.summary}</p>}
          {getIt}
          <div className="meta">
            {s.authorPhoto && <img className="avatar" src={img(s.authorPhoto, 96)} alt="" />}
            <span>{s.authorName}</span>
            {g.updatedAt && <><span>·</span><span>Updated {formatDate(g.updatedAt)}</span></>}
            <span>·</span><span>{g.readMinutes} min read</span>
            <span>·</span><span>{g.sizeKb} KB Markdown</span>
            {g.downloads >= 10 && <><span>·</span><span>{number(g.downloads)} downloads</span></>}
          </div>
          {g.coverImage && <img className="article-cover guide-hero" src={img(g.coverImage, 1400)} alt="" width={1600} height={900} fetchPriority="high" />}
        </header>

        <div className="article-grid">
          <div className="article-main">
            {g.useCases.length > 0 && (
              <div className="card guide-uses-box">
                <div className="eyebrow">Use it to</div>
                <ul>{g.useCases.map((u) => <li key={u}>{u}</li>)}</ul>
              </div>
            )}
            <div className="prose" id="article-body" dangerouslySetInnerHTML={{ __html: html }} />
            {g.tags.length > 0 && <div className="tags">{g.tags.map((t) => <span key={t} className="chip chip-soft">#{t}</span>)}</div>}

            <div className="card guide-end">
              <FileBadge />
              <div>
                <strong>Keep this guide</strong>
                <p className="muted small">It&apos;s a plain text file. Open it in any editor, Notion or Obsidian, or give it to your AI assistant and ask it to walk you through each step.</p>
                {getIt}
              </div>
            </div>
          </div>
          <aside className="article-side">
            <div className="guide-aside">
            <div className="card guide-side">
              <FileBadge small />
              <strong>{file}</strong>
              <span className="muted small">{g.sizeKb} KB · free, no sign-up</span>
              <a className="btn btn-primary btn-sm" href={downloadUrl(g.slug)} download={file}>Download</a>
            </div>
            {toc.length > 1 && (
              <nav className="toc card" aria-label="On this page">
                <div className="eyebrow">On this page</div>
                {toc.map((t) => <a key={t.id} className={`toc-l${t.level}`} href={`#${t.id}`}>{t.text}</a>)}
              </nav>
            )}
            </div>
          </aside>
        </div>

        {g.others.length > 0 && (
          <section className="section">
            <div className="section-head"><h2>More <span className="serif">guides</span></h2><Link className="link-arrow" href="/guides">All guides →</Link></div>
            <div className="guide-grid">{g.others.map((o) => <GuideTile key={o.id} g={o} />)}</div>
          </section>
        )}
      </article>
    </>
  );
}
