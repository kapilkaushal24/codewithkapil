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
        <p className="lead">Step-by-step guides with prompts you can copy. Read them here, or download the file and work through it with Claude or ChatGPT. No sign-up.</p>
      </section>
      <section className="container section-tight">
        {items.length === 0
          ? <div className="card empty"><h3>The first guides are on their way</h3><p className="muted">Check back soon.</p></div>
          : <><h2 className="sr-only">All guides</h2><div className="guide-grid">{items.map((g, i) => <GuideTile key={g.id} g={g} eager={i < 2} />)}</div></>}
      </section>
    </>
  );
}
