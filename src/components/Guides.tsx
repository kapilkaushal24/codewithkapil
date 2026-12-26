import Link from "next/link";
import { img } from "@/lib/img";
import type { GuideCard } from "@/lib/types";

export const downloadUrl = (slug: string) => `/api/guides/${encodeURIComponent(slug)}/download`;

export function FileBadge({ small }: { small?: boolean }) {
  return <span className={`md-badge${small ? " sm" : ""}`} aria-hidden="true"><span>.md</span></span>;
}

/** A guide on the Guides page and under "More guides": its thumbnail, what it is about, and both ways to get it. */
export function GuideTile({ g, eager }: { g: GuideCard; eager?: boolean }) {
  const href = `/guides/${g.slug}`;
  return (
    <article className="card post-card guide-card">
      <Link href={href} className="post-cover guide-cover" tabIndex={-1} aria-hidden="true">
        {g.coverImage
          ? <img src={img(g.coverImage, 1200)} alt="" width={1600} height={900} loading={eager ? undefined : "lazy"} />
          : <span className="cover-fallback"><FileBadge /></span>}
      </Link>
      <div className="post-body">
        <div className="meta">
          {g.tags.slice(0, 3).map((t) => <span key={t} className="chip chip-soft">{t}</span>)}
          <span>{g.readMinutes} min read</span>
        </div>
        <h3><Link href={href}>{g.title}</Link></h3>
        {g.summary && <p>{g.summary}</p>}
        <div className="guide-actions">
          <span className="link-arrow" aria-hidden="true">Read the guide →</span>
          <a className="btn btn-ghost btn-sm" href={downloadUrl(g.slug)} download={`${g.slug}.md`} aria-label={`Download ${g.title} as a Markdown file`}>↓ Download .md</a>
        </div>
      </div>
    </article>
  );
}
