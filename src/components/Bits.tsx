import Link from "next/link";
import type { CourseCard as Course, Faq, Freebie, IssueSummary, PostCard as Post, Project, Settings, Testimonial, Tool } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { img } from "@/lib/img";
import { NEWSLETTER_COVER, splitIssue } from "@/lib/covers";
import { SubscribeForm } from "./SubscribeForm";

/** Social links; only the ones filled in under Settings → Contact & social are shown. */
const ICON: Record<string, React.ReactNode> = {
  linkedin: <path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.75h4v11H3zm7 0h3.8v1.6h.05c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.78 2.6 4.78 6v5.45h-4v-4.83c0-1.15-.02-2.63-1.6-2.63-1.6 0-1.85 1.25-1.85 2.55v4.91h-4z" />,
  github: <path d="M12 .5a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.4 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.9 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5z" />,
  x: <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.78zm-1.08 16.17h1.7L7.4 4.73H5.58z" />,
  instagram: <path d="M12 2.2c3.2 0 3.58 0 4.85.07 3.25.15 4.77 1.7 4.92 4.92.06 1.27.07 1.65.07 4.85s0 3.58-.07 4.85c-.15 3.22-1.66 4.77-4.92 4.92-1.27.06-1.64.07-4.85.07s-3.58 0-4.85-.07c-3.26-.15-4.77-1.7-4.92-4.92C2.17 15.58 2.16 15.2 2.16 12s0-3.58.07-4.85C2.38 3.92 3.9 2.38 7.15 2.23 8.42 2.17 8.8 2.16 12 2.16zm0 4.66a5.14 5.14 0 1 0 0 10.28 5.14 5.14 0 0 0 0-10.28zm0 8.48a3.34 3.34 0 1 1 0-6.68 3.34 3.34 0 0 1 0 6.68zm5.34-9.86a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4z" />,
  youtube: <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.3 3.6z" />,
  topmate: <path d="M7 2v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2h-2V2h-2v2H9V2zm-2 7h14v11H5zm2 2v2h2v-2zm4 0v2h2v-2zm4 0v2h2v-2zm-8 4v2h2v-2zm4 0v2h2v-2z" />,
  mail: <path d="M2 5h20v14H2zm2 2v.5l8 5 8-5V7zm0 2.86V17h16V9.86l-8 5z" />,
  rss: <path d="M4 4.5a15.5 15.5 0 0 1 15.5 15.5h-3A12.5 12.5 0 0 0 4 7.5zm0 6a9.5 9.5 0 0 1 9.5 9.5h-3A6.5 6.5 0 0 0 4 13.5zM6 16a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" />,
};
const Icon = ({ k }: { k: string }) => <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">{ICON[k]}</svg>;

export function Social({ s }: { s: Settings }) {
  const ext = { target: "_blank", rel: "noopener me" } as const;
  const links: [string, string | null, string][] = [
    ["linkedin", s.linkedInUrl, "LinkedIn"], ["x", s.xUrl, "X"], ["instagram", s.instagramUrl, "Instagram"],
    ["github", s.gitHubUrl, "GitHub"], ["youtube", s.youTubeUrl, "YouTube"], ["topmate", s.topmateUrl, "Book a call on Topmate"],
  ];
  return (
    <div className="social">
      {links.filter(([, url]) => url).map(([k, url, label]) => <a key={k} href={url!} {...ext} aria-label={label} title={label} data-cursor={label.split(" ")[0]}><Icon k={k} /></a>)}
      {s.contactEmail && <a href={`mailto:${s.contactEmail}`} aria-label="Email" title="Email"><Icon k="mail" /></a>}
      <a href="/rss.xml" aria-label="RSS feed" title="RSS"><Icon k="rss" /></a>
    </div>
  );
}

/** "Book a 1:1 call" button for the Topmate link. */
export function BookCall({ s, className = "btn btn-line" }: { s: Settings; className?: string }) {
  if (!s.topmateUrl) return null;
  return <a className={className} href={s.topmateUrl} target="_blank" rel="noopener">Book a 1:1 call <span className="arr">↗</span></a>;
}

export function PostCard({ p }: { p: Post }) {
  return (
    <article className="card post-card">
      <Link href={`/blog/${p.slug}`} className="post-cover" tabIndex={-1} aria-hidden="true">
        {p.coverImage ? <img src={img(p.coverImage, 800)} alt="" width={1600} height={1000} loading="lazy" /> : <span className="cover-fallback">{p.category?.name ?? "Article"}</span>}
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
        {c.coverImage && <img src={img(c.coverImage, 800)} alt="" width={1600} height={1000} loading="lazy" />}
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
            <span className="muted small">{c.plannedLessons > c.lessons ? `${c.lessons} of ${c.plannedLessons} lessons out` : `${c.lessons} lessons`}{c.hours > 0 ? ` · about ${c.hours} hours in full` : ""}</span>
            <Link className="btn btn-sm btn-ghost" href={`/courses/${c.slug}`}>View course →</Link>
          </div>
        )}
      </div>
    </article>
  );
}

/** The newsletter cover with the issue's own number on it. */
export function IssueCover({ subject, width = 800, eager }: { subject: string; width?: number; eager?: boolean }) {
  const { number } = splitIssue(subject);
  return (
    <div className="post-cover issue-cover">
      <img src={img(NEWSLETTER_COVER, width)} alt="" width={1600} height={1000} loading={eager ? undefined : "lazy"} />
      {number && <span className="issue-no" aria-hidden="true"><small>Issue</small>{number.padStart(2, "0")}</span>}
    </div>
  );
}

export function IssueCard({ i }: { i: IssueSummary }) {
  return (
    <article className="card post-card">
      <IssueCover subject={i.subject} />
      <div className="post-body">
        <div className="meta"><span>{formatDate(i.publishedAt)}</span></div>
        <h3><Link href={`/newsletter/${i.slug}`}>{splitIssue(i.subject).title}</Link></h3>
        {i.preview && <p>{i.preview}</p>}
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
      {s.authorPhoto && <img src={img(s.authorPhoto, 240)} alt={s.authorName} loading="lazy" />}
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

export function ProjectCard({ p }: { p: Project }) {
  const ext = (u: string) => /^https?:/.test(u) ? { target: "_blank", rel: "noopener" } : {};
  return (
    <article className="card project-card">
      <div className="project-top"><span className="tool-icon">{p.icon}</span><h3>{p.name}</h3></div>
      <p className="muted small">{p.summary}</p>
      {p.tags.length > 0 && <div className="tags">{p.tags.map((t) => <span key={t} className="chip chip-soft">{t}</span>)}</div>}
      <div className="row-gap project-links">
        {p.repoUrl && <a className="btn btn-ghost btn-sm" href={p.repoUrl} {...ext(p.repoUrl)}>Source code ↗</a>}
        {p.demoUrl && <a className="btn btn-ghost btn-sm" href={p.demoUrl} {...ext(p.demoUrl)}>{/^https?:/.test(p.demoUrl) ? "Live demo ↗" : "Learn more →"}</a>}
      </div>
    </article>
  );
}

/** "title | text" lines as numbered cards. */
export function Steps({ items }: { items: { title: string; text: string }[] }) {
  return (
    <div className="grid grid-4">
      {items.map((x, i) => <div key={i} className="card step"><span className="num">{String(i + 1).padStart(2, "0")}</span><h3>{x.title}</h3><p className="muted small">{x.text}</p></div>)}
    </div>
  );
}

/** A free download with its sign-up form: the reader subscribes and gets the file. */
export function FreebieCta({ f, source, compact = false, heading: Heading = "h2" }: { f: Freebie; source: string; compact?: boolean; heading?: "h1" | "h2" }) {
  return (
    <section className={`card freebie-cta${compact ? " is-compact" : ""}`} aria-label={`Free download: ${f.title}`}>
      <div className="freebie-art" aria-hidden="true">
        {f.coverImage ? <img src={img(f.coverImage, 700)} alt="" loading="lazy" /> : <div className="freebie-doc"><span>PDF</span><b>{f.title}</b></div>}
      </div>
      <div>
        <div className="eyebrow">Free download</div>
        <Heading className="freebie-title">{f.title}</Heading>
        <p className="muted">{f.summary}</p>
        {!compact && f.includes.length > 0 && <ul className="checks">{f.includes.map((x) => <li key={x}>{x}</li>)}</ul>}
        <SubscribeForm source={source} freebie={f.slug} button={f.buttonText || "Get it free"} />
        <p className="small muted" style={{ marginTop: ".7rem" }}>You also get the weekly newsletter. Unsubscribe any time.</p>
      </div>
    </section>
  );
}

/** A slowly turning circular stamp, e.g. around a portrait: "NAME • TOPIC • TOPIC •". */
export function Stamp({ text, center = "✦" }: { text: string; center?: string }) {
  const words = `${text} • `.repeat(Math.max(1, Math.ceil(56 / (text.length + 3))));
  return (
    <span className="stamp" aria-hidden="true">
      <svg viewBox="0 0 200 200">
        <defs><path id="stamp-circle" d="M100,100 m-76,0 a76,76 0 1,1 152,0 a76,76 0 1,1 -152,0" /></defs>
        <text><textPath href="#stamp-circle" textLength="477">{words}</textPath></text>
      </svg>
      <b>{center}</b>
    </span>
  );
}
