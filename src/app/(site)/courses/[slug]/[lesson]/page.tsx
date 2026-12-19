import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import { api } from "@/lib/api";
import type { LessonPayload } from "@/lib/types";
import { CompleteButton, CourseProgress, LessonLink } from "@/components/Progress";

const getLesson = cache((course: string, lesson: string) =>
  api<LessonPayload>(`/api/courses/${encodeURIComponent(course)}/lessons/${encodeURIComponent(lesson)}`));

export async function generateMetadata({ params }: PageProps<"/courses/[slug]/[lesson]">): Promise<Metadata> {
  const { slug, lesson } = await params;
  const d = await getLesson(slug, lesson);
  return { title: `${d.lesson.title} · ${d.course.title}`, description: d.lesson.summary ?? d.course.summary ?? undefined };
}

export default async function LessonPage({ params }: PageProps<"/courses/[slug]/[lesson]">) {
  const { slug, lesson } = await params;
  const { course: c, lesson: l, index, total, publishedTotal, prev, next, isAdmin } = await getLesson(slug, lesson);

  return (
    <div className="container lesson-layout">
      <aside className="lesson-nav card">
        <Link className="small" href={`/courses/${c.slug}`}>← {c.title}</Link>
        <CourseProgress course={c.slug} total={publishedTotal} alwaysShow />
        {c.modules.map((m) => (
          <div key={m.id}>
            <div className="lesson-mod">{m.title}</div>
            <ol>
              {m.lessons.map((x) => (
                <li key={x.id} className={x.id === l.id ? "current" : undefined}>
                  {x.isPublished || isAdmin ? <LessonLink course={c.slug} lesson={x.slug} title={x.title} /> : <span className="muted">{x.title} · soon</span>}
                </li>
              ))}
            </ol>
          </div>
        ))}
      </aside>
      <article className="lesson-main">
        <div className="eyebrow">Lesson {index + 1} of {total}{l.durationMinutes > 0 ? ` · ${l.durationMinutes} min` : ""}</div>
        <h1>{l.title}</h1>
        {l.summary && <p className="lead">{l.summary}</p>}
        {l.embedUrl ? (
          <div className="video"><iframe src={l.embedUrl} title={l.title} allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" /></div>
        ) : l.videoUrl ? (
          <p><a className="btn btn-ghost" href={l.videoUrl} target="_blank" rel="noopener">▶ Watch the video</a></p>
        ) : null}
        <div className="prose" dangerouslySetInnerHTML={{ __html: l.html }} />
        <div className="lesson-actions"><CompleteButton course={c.slug} lesson={l.slug} /></div>
        <nav className="prev-next">
          {prev ? <Link className="card" href={`/courses/${c.slug}/${prev.slug}`}><span className="muted small">← Previous</span><strong>{prev.title}</strong></Link> : <span />}
          {next ? <Link className="card right" href={`/courses/${c.slug}/${next.slug}`}><span className="muted small">Next →</span><strong>{next.title}</strong></Link>
            : <Link className="card right" href={`/courses/${c.slug}`}><span className="muted small">Finished?</span><strong>Back to the course</strong></Link>}
        </nav>
      </article>
    </div>
  );
}
