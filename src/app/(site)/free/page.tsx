import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { api } from "@/lib/api";
import type { Freebie } from "@/lib/types";

export const generateMetadata = (): Promise<Metadata> => pageMeta({
  path: "/free", title: "Free .NET interview guides and downloads",
  description: "Free PDFs for .NET developers: interview questions with clear answers and guides you can keep and use offline.",
});

export default async function FreeList() {
  const items = await api<Freebie[]>("/api/free");
  return (
    <>
      <section className="page-head container">
        <div className="eyebrow">Free downloads · {items.length}</div>
        <h1>Free <span className="serif">downloads</span></h1>
        <p className="lead">Cheat sheets, checklists and templates you can keep. Each one is free when you join the newsletter.</p>
      </section>
      <section className="container section-tight">
        {items.length === 0
          ? <div className="card empty"><h3>Downloads are on their way</h3><p className="muted">Check back soon.</p></div>
          : <><h2 className="sr-only">All downloads</h2><div className="grid grid-3">{items.map((f) => (
            <Link key={f.id} className="card start-card" href={`/free/${f.slug}`}>
              <div className="freebie-doc sm" aria-hidden="true"><span>PDF</span><b>{f.title}</b></div>
              <h3>{f.title}</h3><p className="muted small">{f.summary}</p><span className="link-arrow">Get it free →</span>
            </Link>
          ))}</div></>}
      </section>
    </>
  );
}
