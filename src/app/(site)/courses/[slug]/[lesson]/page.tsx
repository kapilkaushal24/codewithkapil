import type { Metadata } from "next";
import { absolute, crumbsLd, pageMeta, personLd } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import Link from "next/link";
import { cache } from "react";
import { api, getSite } from "@/lib/api";
import type { LessonPayload } from "@/lib/types";
import { CourseProgress, LessonFinish, LessonGate, LessonLink, PlaceKeeper, QuickCheck } from "@/components/Progress";

const getLesson = cache((course: string, lesson: string) =>
  api<LessonPayload>(`/api/courses/${encodeURIComponent(course)}/lessons/${encodeURIComponent(lesson)}`));

export async function generateMetadata({ params }: PageProps<"/courses/[slug]/[lesson]">): Promise<Metadata> {
  const { slug, lesson } = await params;
  const d = await getLesson(slug, lesson);
  return pageMeta({
    path: `/courses/${slug}/${lesson}`, title: d.lesson.title, description: d.lesson.summary ?? d.course.summary, image: d.course.coverImage,
    more: `A lesson from the course ${d.course.title}.`,
  });
}

export default async function LessonPage({ params }: PageProps<"/courses/[slug]/[lesson]">) {
  const { slug, lesson } = await params;
  const [{ settings: s }, { course: c, lesson: l, prev, next, upcoming, isAdmin }] = await Promise.all([getSite(), getLesson(slug, lesson)]);
  const all = c.modules.flatMap((m) => m.lessons);
  const number = all.findIndex((x) => x.id === l.id) + 1;
  const live = all.filter((x) => x.isPublished);
  const published = live.map((x) => x.slug);
  // Lessons open in order: each published lesson waits for the published lesson before it
  const before = (id: number) => { const i = live.findIndex((x) => x.id === id); return i > 0 ? { slug: live[i - 1].slug, title: live[i - 1].title, number: all.indexOf(live[i - 1]) + 1 } : null; };
  const steps = [...l.toc.filter((t) => t.level === 2), ...(l.quiz.length ? [{ level: 2, id: "quick-check", text: "Quick check" }] : [])];
  const isFile = /\.(mp4|webm)$/i.test(l.videoUrl ?? "");

  const outline = (
    <>
      <CourseProgress course={c.slug} lessons={published} alwaysShow />
      {c.modules.map((m) => (
        <div key={m.id}>
          <div className="lesson-mod">{m.title}</div>
          <ol>
            {m.lessons.map((x) => (
              <li key={x.id} className={x.id === l.id ? "current" : undefined}>
                {x.isPublished ? <LessonLink course={c.slug} lesson={x.slug} title={x.title} current={x.id === l.id} after={isAdmin ? null : before(x.id)} />
                  : <span className="lesson-soon">{x.id === l.id ? <span>{x.title}</span> : <Link href={`/courses/${c.slug}/${x.slug}`}>{x.title}</Link>}<span className="soon-tag">Draft</span></span>}
              </li>
            ))}
          </ol>
        </div>
      ))}
    </>
  );

  return (
    <div className="container lesson-layout">
      <JsonLd items={[crumbsLd(s, [["Courses", "/courses"], [c.title, `/courses/${c.slug}`], [l.title, `/courses/${c.slug}/${l.slug}`]]), {
        "@type": "LearningResource", learningResourceType: "Lesson", name: l.title, description: l.summary ?? undefined, inLanguage: "en",
        url: absolute(s, `/courses/${c.slug}/${l.slug}`), timeRequired: l.durationMinutes > 0 ? `PT${l.durationMinutes}M` : undefined,
        author: personLd(s), isPartOf: { "@type": "Course", name: c.title, url: absolute(s, `/courses/${c.slug}`), provider: { "@id": absolute(s, "/about#person") } },
      }]} />
      <div className="progress" aria-hidden="true"><span id="read-progress" /></div>
      <nav className="lesson-nav card" aria-label="Course lessons">
        <Link className="small" href={`/courses/${c.slug}`}>← {c.title}</Link>
        {outline}
      </nav>
      <article className="lesson-main">
        <nav className="crumbs small lesson-crumbs" aria-label="Breadcrumb"><Link href={`/courses/${c.slug}`}>← {c.title}</Link></nav>
        <div className="eyebrow">Lesson {number} of {all.length}{l.durationMinutes > 0 ? ` · ${l.durationMinutes} min` : ""}</div>
        {!all.find((x) => x.id === l.id)?.isPublished && <div className="chip chip-soft">Draft — only visible to you</div>}
        <h1>{l.title}</h1>
        {l.summary && <p className="lead">{l.summary}</p>}
        <LessonGate course={c.slug} after={isAdmin ? null : before(l.id)} isAdmin={isAdmin}>
        <PlaceKeeper key={l.slug} course={c.slug} courseTitle={c.title} lesson={l.slug} title={l.title} />

        <div className="lesson-menus">
          {steps.length > 1 && (
            <details>
              <summary>On this page</summary>
              <ol className="step-list">{steps.map((t) => <li key={t.id}><a href={`#${t.id}`}>{t.text}</a></li>)}</ol>
            </details>
          )}
          <details>
            <summary>All lessons</summary>
            <div className="lesson-nav-in">{outline}</div>
          </details>
        </div>

        {l.embedUrl ? (
          <div className="video"><iframe src={l.embedUrl} title={l.title} allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen loading="lazy" /></div>
        ) : isFile ? (
          <div className="video"><video src={l.videoUrl!} poster={l.videoUrl!.replace(/\.\w+$/, ".jpg")} controls muted playsInline preload="none" aria-label={`Short video for ${l.title}`} /></div>
        ) : l.videoUrl ? (
          <p><a className="btn btn-ghost" href={l.videoUrl} target="_blank" rel="noopener">▶ Watch the video</a></p>
        ) : null}
        <div className="prose" id="article-body" dangerouslySetInnerHTML={{ __html: l.html }} />
        <QuickCheck key={`qc-${l.id}`} items={l.quiz} course={c.slug} lesson={l.slug} />
        <LessonFinish course={c.slug} lesson={l.slug} number={number} next={next} upcoming={upcoming} newsletter={s.navNewsletter} hasQuiz={l.quiz.length > 0} />
        </LessonGate>
        <p className="muted small stuck">Stuck on something? <Link href={`/contact?subject=${encodeURIComponent(`Question about lesson ${number}: ${l.title}`)}`}>Ask me about this lesson</Link></p>
        {prev && <nav className="prev-next" aria-label="Previous lesson"><Link className="card" href={`/courses/${c.slug}/${prev.slug}`}><span className="muted small">← Previous</span><strong>{prev.title}</strong></Link></nav>}
      </article>
      {steps.length > 1 && (
        <aside className="lesson-toc">
          <nav className="toc" aria-label="On this page">
            <div className="eyebrow">On this page</div>
            {steps.map((t) => <a key={t.id} href={`#${t.id}`}>{t.text}</a>)}
          </nav>
        </aside>
      )}
    </div>
  );
}
