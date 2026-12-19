import type { Metadata } from "next";
import { api, getSite } from "@/lib/api";
import type { Project } from "@/lib/types";
import { ProjectCard } from "@/components/Bits";

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSite();
  return { title: "Projects", description: s.projectsIntro };
}

export default async function Projects() {
  const [{ settings: s }, projects] = await Promise.all([getSite(), api<Project[]>("/api/projects")]);
  return (
    <>
      <section className="page-head container">
        <div className="eyebrow">Projects · {projects.length}</div>
        <h1>Things I <span className="serif">build</span></h1>
        <p className="lead">{s.projectsIntro}</p>
      </section>
      <section className="container section-tight">
        {projects.length === 0
          ? <div className="card empty"><h3>Projects are on their way</h3><p className="muted">Check back soon.</p></div>
          : <div className="grid grid-3">{projects.map((p) => <ProjectCard key={p.id} p={p} />)}</div>}
      </section>
    </>
  );
}
