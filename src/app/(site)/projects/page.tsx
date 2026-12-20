import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { api, getSite } from "@/lib/api";
import type { Project } from "@/lib/types";
import { ProjectCard } from "@/components/Bits";

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSite();
  return pageMeta({ path: "/projects", title: ".NET projects and sample apps", description: s.projectsIntro, more: `By ${s.authorName}, for .NET, AI and cloud developers.` });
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
          : <><h2 className="sr-only">All projects</h2><div className="grid grid-3">{projects.map((p) => <ProjectCard key={p.id} p={p} />)}</div></>}
      </section>
    </>
  );
}
