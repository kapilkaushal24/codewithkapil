import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { api } from "@/lib/api";
import type { GuideCard } from "@/lib/types";
import { GuideTile } from "@/components/Guides";

export const generateMetadata = (): Promise<Metadata> => pageMeta({
  path: "/guides", title: "Free guides to read and download",
  description: "Step-by-step guides as Markdown files. Read them here, download them in one click and keep them, or hand them to your AI assistant. No sign-up.",
});

export default async function Guides() {
  const items = await api<GuideCard[]>("/api/guides");
  return (
    <>
      <section className="page-head container">
        <div className="eyebrow">Guides · {items.length}</div>
        <h1>Free <span className="serif">guides</span></h1>
        <p className="lead">Step-by-step guides you can read here or download as a Markdown file. Keep them in your notes, or give one to Claude or ChatGPT and work through it together. No sign-up.</p>
      </section>
      <section className="container section-tight">
        {items.length === 0
          ? <div className="card empty"><h3>The first guides are on their way</h3><p className="muted">Check back soon.</p></div>
          : <><h2 className="sr-only">All guides</h2><div className="grid grid-3 guide-grid">{items.map((g) => <GuideTile key={g.id} g={g} />)}</div></>}
      </section>
    </>
  );
}
