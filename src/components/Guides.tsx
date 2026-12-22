import Link from "next/link";
import type { GuideCard } from "@/lib/types";

export const downloadUrl = (slug: string) => `/api/guides/${encodeURIComponent(slug)}/download`;

export function FileBadge({ small }: { small?: boolean }) {
  return <span className={`md-badge${small ? " sm" : ""}`} aria-hidden="true"><span>.md</span></span>;
}

/** A guide on the Guides page and under "More guides": what it helps with, and both ways to get it. */
export function GuideTile({ g }: { g: GuideCard }) {
  return (
    <article className="card guide-card">
      <div className="guide-top">
        <FileBadge small />
        <span className="meta">{g.readMinutes} min read · {g.sizeKb} KB</span>
      </div>
      <h3><Link href={`/guides/${g.slug}`}>{g.title}</Link></h3>
      {g.summary && <p className="muted small">{g.summary}</p>}
      {g.useCases.length > 0 && (
        <div className="guide-uses">
          <span className="eyebrow">Use it to</span>
          <ul>{g.useCases.slice(0, 3).map((u) => <li key={u}>{u}</li>)}</ul>
        </div>
      )}
      {g.tags.length > 0 && <div className="tags">{g.tags.map((t) => <span key={t} className="chip chip-soft">{t}</span>)}</div>}
      <div className="guide-actions">
        <Link className="btn btn-ghost btn-sm" href={`/guides/${g.slug}`}>Read it here</Link>
        <a className="btn btn-primary btn-sm" href={downloadUrl(g.slug)} download={`${g.slug}.md`}>Download .md</a>
      </div>
    </article>
  );
}
