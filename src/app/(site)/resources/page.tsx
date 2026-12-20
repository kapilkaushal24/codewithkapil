import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { api } from "@/lib/api";
import type { Tool } from "@/lib/types";
import { ToolCard } from "@/components/Bits";

export const generateMetadata = (): Promise<Metadata> => pageMeta({
  path: "/resources", title: "Tools and resources for .NET developers",
  description: "The tools, templates and resources I use to build .NET software, work with AI and create content, with a note on each one.",
});

export default async function Resources() {
  const groups = await api<{ name: string; items: Tool[] }[]>("/api/resources");
  return (
    <>
      <section className="page-head container">
        <div className="eyebrow">{groups.reduce((n, g) => n + g.items.length, 0)} tools · {groups.length} categories</div>
        <h1>Tools &amp; <span className="serif">resources</span></h1>
        <p className="lead">The tools, templates and kits I use to build software and create content — all in one place.</p>
      </section>
      <nav className="container tool-jump" aria-label="Tool categories">
        {groups.map((g) => <a key={g.name} className="chip chip-soft" href={`#${g.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}>{g.name} <span className="muted">{g.items.length}</span></a>)}
      </nav>
      {groups.map((g) => (
        <section key={g.name} id={g.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")} className="container section-tight">
          <div className="section-head"><h2>{g.name}</h2></div>
          <div className="grid grid-3">{g.items.map((t) => <ToolCard key={t.id} t={t} />)}</div>
        </section>
      ))}
    </>
  );
}
