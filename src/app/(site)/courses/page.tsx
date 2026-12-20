import type { Metadata } from "next";
import { absolute, crumbsLd, pageMeta } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import Link from "next/link";
import { api, getSite } from "@/lib/api";
import type { CourseCard as Course, Faq } from "@/lib/types";
import { plural } from "@/lib/format";
import { CourseCard, CtaCompact, FaqList } from "@/components/Bits";
import { ResumeCard } from "@/components/Progress";

interface CoursesPayload { startHere: { title: string; text: string; link: string | null }[]; active: Course[]; soon: Course[]; lessons: number; allFree: boolean; faqs: Faq[] }

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSite();
  return pageMeta({ path: "/courses", title: "Free .NET and cloud courses", description: s.coursesIntro });
}

export default async function Courses() {
  const [{ settings: s }, data] = await Promise.all([getSite(), api<CoursesPayload>("/api/courses")]);
  return (
    <>
      <JsonLd items={[crumbsLd(s, [["Courses", "/courses"]]), {
        "@type": "ItemList", itemListElement: data.active.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.title, url: absolute(s, `/courses/${c.slug}`) })),
      }]} />
      <section className="page-head container">
        <div className="eyebrow">{plural(data.active.length, "course")} · {data.lessons} lessons{data.allFree ? " · all free" : ""}</div>
        <h1>Free <span className="serif">courses</span></h1>
        <p className="lead">{s.coursesIntro}</p>
      </section>
      <ResumeCard courses={data.active.map((c) => c.slug)} />
      <section className="container section-tight">
        <h2 className="sr-only">All courses</h2>
        <div className="grid grid-3">{data.active.map((c) => <CourseCard key={c.id} c={c} />)}</div>
      </section>
      {data.startHere.length > 0 && (
        <section className="container section">
          <div className="section-head"><h2>Where should I <span className="serif">start?</span></h2></div>
          <div className="grid grid-3">
            {data.startHere.map((x) => {
              const body = <><h3>{x.title}</h3><p className="muted small">{x.text}</p>{x.link && <span className="link-arrow">Go →</span>}</>;
              return x.link ? <Link key={x.title} className="card start-card" href={x.link}>{body}</Link> : <div key={x.title} className="card start-card">{body}</div>;
            })}
          </div>
        </section>
      )}
      {data.soon.length > 0 && (
        <section className="container section">
          <div className="section-head"><h2>Coming next</h2></div>
          <div className="grid grid-3">{data.soon.map((c) => <CourseCard key={c.id} c={c} />)}</div>
          {s.navNewsletter && <div style={{ marginTop: "2rem" }}><CtaCompact title="Get notified when new courses launch" text="Subscribers hear first." source="courses-notify" /></div>}
        </section>
      )}
      {data.faqs.length > 0 && (
        <section className="container section narrow">
          <div className="section-head"><h2>Questions</h2></div>
          <FaqList items={data.faqs} />
        </section>
      )}
    </>
  );
}
