import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { api } from "@/lib/api";
import { plural } from "@/lib/format";

interface Payload {
  categories: { id: number; name: string; slug: string; description: string | null; color: string; count: number }[];
  tags: { name: string; count: number }[];
}

export const generateMetadata = (): Promise<Metadata> => pageMeta({
  path: "/categories", title: "Browse .NET, AI and cloud topics",
  description: "Every article and course grouped by topic: .NET and C#, AI, Azure and DevOps, architecture, and growing your career as an engineer.",
});

export default async function Categories() {
  const d = await api<Payload>("/api/categories");
  return (
    <>
      <section className="page-head container">
        <h1>Browse by <span className="serif">topic</span></h1>
        <p className="lead">Every article, grouped by what it covers.</p>
      </section>
      <section className="container section-tight">
        <h2 className="sr-only">Topics</h2>
        <div className="grid grid-3">
          {d.categories.map((c) => (
            <Link key={c.id} className="card cat-card" href={`/topics/${c.slug}`} style={{ "--chip": c.color } as React.CSSProperties}>
              <span className="cat-dot" />
              <h3>{c.name}</h3>
              <p className="muted small">{c.description}</p>
              <span className="muted small">{plural(c.count, "article")} →</span>
            </Link>
          ))}
        </div>
        {d.tags.length > 0 && (
          <>
            <div className="section-head" style={{ marginTop: "3rem" }}><h2>Tags</h2></div>
            <div className="tags">
              {d.tags.map((t) => <Link key={t.name} className="chip chip-soft" href={`/blog?tag=${encodeURIComponent(t.name)}`}>#{t.name} <span className="muted">{t.count}</span></Link>)}
            </div>
          </>
        )}
      </section>
    </>
  );
}
