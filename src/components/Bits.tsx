import Link from "next/link";
import type { CourseCard as Course, Faq, PostCard as Post, Settings, Testimonial, Tool } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { SubscribeForm } from "./SubscribeForm";

/** Social links; only the ones filled in under Settings → Contact & social are shown. */
export function Social({ s }: { s: Settings }) {
  const ext = { target: "_blank", rel: "noopener" } as const;
  return (
    <div className="social">
      {s.linkedInUrl && <a href={s.linkedInUrl} {...ext} aria-label="LinkedIn" title="LinkedIn">in</a>}
      {s.gitHubUrl && (
        <a href={s.gitHubUrl} {...ext} aria-label="GitHub" title="GitHub">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 .5a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.9 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5z" /></svg>
        </a>
      )}
      {s.youTubeUrl && <a href={s.youTubeUrl} {...ext} aria-label="YouTube" title="YouTube">▶</a>}
      {s.xUrl && <a href={s.xUrl} {...ext} aria-label="X" title="X">𝕏</a>}
      {s.instagramUrl && <a href={s.instagramUrl} {...ext} aria-label="Instagram" title="Instagram">ig</a>}
      {s.contactEmail && <a href={`mailto:${s.contactEmail}`} aria-label="Email" title="Email">@</a>}
      <a href="/rss.xml" aria-label="RSS feed" title="RSS">rss</a>
    </div>
  );
}

export function PostCard({ p }: { p: Post }) {
  return (
    <article className="card post-card">
      <Link href={`/blog/${p.slug}`} className="post-cover" tabIndex={-1} aria-hidden="true">
        {p.coverImage ? <img src={p.coverImage} alt="" loading="lazy" /> : <span className="cover-fallback">{p.category?.name ?? "Article"}</span>}
      </Link>
      <div className="post-body">
        <div className="meta">
          {p.category && (
            <Link className="chip" style={{ "--chip": p.category.color } as React.CSSProperties} href={`/blog?category=${p.category.slug}`}>{p.category.name}</Link>
          )}
          <span>{formatDate(p.publishedAt)}</span>
          <span>·</span>
          <span>{p.readMinutes} min read</span>
        </div>
        <h3><Link href={`/blog/${p.slug}`}>{p.title}</Link></h3>
        {p.excerpt && <p className="muted">{p.excerpt}</p>}
      </div>
    </article>
  );
}

export function CourseCard({ c }: { c: Course }) {
  const soon = c.status === "ComingSoon";
  return (
    <article className={`card course-card${soon ? " is-soon" : ""}`}>
      <div className="course-top">
        {c.coverImage && <img src={c.coverImage} alt="" loading="lazy" />}
        <div className="course-tags">
          {soon ? <span className="chip chip-soft">Coming soon</span>
            : c.isFree ? <span className="chip chip-green">Free</span>
            : c.price ? <span className="chip">{c.price}</span> : null}
          <span className="chip chip-soft">{c.level}</span>
        </div>
      </div>
      <div className="post-body">
        {c.techTag && <div className="eyebrow">{c.techTag}</div>}
        <h3>{soon ? c.title : <Link href={`/courses/${c.slug}`}>{c.title}</Link>}</h3>
        <p className="muted">{c.summary}</p>
        {!soon && (
          <div className="course-foot">
            <span className="muted small">{c.lessons} lessons{c.hours > 0 ? ` · ${c.hours}+ hours` : ""}</span>
            <Link className="btn btn-sm btn-ghost" href={`/courses/${c.slug}`}>Start →</Link>
          </div>
        )}
      </div>
    </article>
  );
}

export function FaqList({ items }: { items: Faq[] }) {
  if (!items.length) return null;
  return (
    <div className="faq">
      {items.map((f) => (
        <details key={f.id}>
          <summary>{f.question}</summary>
          <div className="prose" dangerouslySetInnerHTML={{ __html: f.answerHtml }} />
        </details>
      ))}
    </div>
  );
}

export function AuthorBox({ s }: { s: Settings }) {
  return (
    <div className="author-box card">
      {s.authorPhoto && <img src={s.authorPhoto} alt={s.authorName} />}
      <div>
        <div className="eyebrow">Written by</div>
        <h3>{s.authorName}</h3>
        <p className="muted small">{s.authorTitle}</p>
        <p>{s.authorShortBio}</p>
        <Social s={s} />
      </div>
    </div>
  );
}

export function ToolCard({ t }: { t: Tool }) {
  return (
    <a className="card tool-card" href={t.url ?? "#"} target="_blank" rel="noopener">
      <span className="tool-icon">{t.icon}</span>
      <div><h3>{t.name}</h3><p className="muted small">{t.description}</p></div>
      <span className="ext" aria-hidden="true">↗</span>
    </a>
  );
}

export function Quote({ t }: { t: Testimonial }) {
  return (
    <figure className="card quote">
      <blockquote>“{t.quote}”</blockquote>
      <figcaption>
        {t.avatar && <img src={t.avatar} alt="" />}
        <span><strong>{t.name}</strong><br /><span className="muted small">{t.role}</span></span>
      </figcaption>
    </figure>
  );
}

export function SectionHead({ num, children, link }: { num?: string; children: React.ReactNode; link?: { href: string; label: string } }) {
  return (
    <div className="section-head">
      {num && <span className="num">{num}</span>}
      <h2>{children}</h2>
      {link && <Link className="link-arrow" href={link.href}>{link.label}</Link>}
    </div>
  );
}

/** Compact newsletter call-to-action used under articles, issues and course lists. */
export function CtaCompact({ title, text, source }: { title: string; text?: string; source: string }) {
  return (
    <div className="cta-band compact">
      <div><h3>{title}</h3>{text && <p className="muted">{text}</p>}</div>
      <SubscribeForm source={source} />
    </div>
  );
}

export function Stats({ items }: { items: { value: string; label: string }[] }) {
  if (!items.length) return null;
  return (
    <div className="stats">
      {items.map((x) => (
        <div className="stat" key={x.label + x.value}><strong data-count>{x.value}</strong><span>{x.label}</span></div>
      ))}
    </div>
  );
}
