import type { Metadata } from "next";
import { api } from "@/lib/api";
import type { Tool } from "@/lib/types";
import { ToolCard } from "@/components/Bits";

export const metadata: Metadata = {
  title: "Tools & resources",
  description: "The tools, templates and resources I use to build software and create content.",
};

export default async function Resources() {
  const groups = await api<{ name: string; items: Tool[] }[]>("/api/resources");
  return (
    <>
      <section className="page-head container">
        <div className="eyebrow">Resources</div>
        <h1>Tools &amp; <span className="serif">resources</span></h1>
        <p className="lead">The tools, templates and kits I use to build software and create content — all in one place.</p>
      </section>
      {groups.map((g) => (
        <section key={g.name} className="container section-tight">
          <div className="section-head"><h2>{g.name}</h2></div>
          <div className="grid grid-3">{g.items.map((t) => <ToolCard key={t.id} t={t} />)}</div>
        </section>
      ))}
    </>
  );
}
