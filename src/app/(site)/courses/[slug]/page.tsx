import type { Metadata } from "next";
import { absolute, crumbsLd, pageMeta, personLd, shareImage } from "@/lib/seo";
import { img } from "@/lib/img";
import { JsonLd } from "@/components/JsonLd";
import Link from "next/link";
import { cache } from "react";
import { api, getSite } from "@/lib/api";
import type { CourseDetail } from "@/lib/types";
import { AuthorBox, CourseCard, FaqList, Quote } from "@/components/Bits";
import { ContinueButton, CourseProgress, LessonLink } from "@/components/Progress";
import { SubscribeForm } from "@/components/SubscribeForm";

const getCourse = cache((slug: string) => api<CourseDetail>(`/api/courses/${encodeURIComponent(slug)}`));

export async function generateMetadata({ params }: PageProps<"/courses/[slug]">): Promise<Metadata> {
  const c = await getCourse((await params).slug);
  return pageMeta({ path: `/courses/${c.slug}`, title: c.title, description: c.summary, image: c.coverImage, index: c.status !== "ComingSoon", more: "A step-by-step course for .NET developers." });
}

export default async function CoursePage({ params }: PageProps<"/courses/[slug]">) {
  const { slug } = await params;
  const [{ settings: s }, c] = await Promise.all([getSite(), getCourse(slug)]);
  const all = c.modules.flatMap((m) => m.lessons);
  const published = all.filter((l) => l.isPublished);
  // Visitors only receive published lessons; unpublished ones reach this page only for a signed-in admin
  const upcoming = c.moreComing ? all.find((l) => !l.isPublished)?.title ?? "" : null;
  const before = (id: number) => { const i = published.findIndex((x) => x.id === id); return i > 0 ? { slug: published[i - 1].slug, title: published[i - 1].title } : null; };
  const minutes = published.reduce((t, l) => t + l.durationMinutes, 0);

  return (
    <>
      <JsonLd items={[crumbsLd(s, [["Courses", "/courses"], [c.title, `/courses/${c.slug}`]]), {
        "@type": "Course", name: c.title, description: c.summary ?? c.title, url: absolute(s, `/courses/${c.slug}`), inLanguage: "en",
        image: c.coverImage ? absolute(s, shareImage(c.coverImage)) : undefined, isAccessibleForFree: c.isFree, educationalLevel: c.level, teaches: c.outcomes,
        provider: personLd(s),
        hasPart: published.map((l) => ({ "@type": "LearningResource", name: l.title, url: absolute(s, `/courses/${c.slug}/${l.slug}`) })),
      }]} />
      <section className="course-hero">
        <div className="container course-hero-grid">
          <div>
            <nav className="crumbs small"><Link href="/courses">Courses</Link><span>/</span><span>{c.title}</span></nav>
            <div className="badges">
              {c.status === "ComingSoon" && <span className="chip chip-soft">Coming soon</span>}
              {c.isFree ? <span className="chip chip-green">Free</span> : c.price ? <span className="chip">{c.price}</span> : null}
              <span className="chip chip-soft">{c.level}</span>
              {c.techTag && <span className="chip chip-soft">{c.techTag}</span>}
            </div>
            <h1>{c.title}</h1>
            <p className="lead">{c.summary}</p>
            <div className="hero-cta">
              <ContinueButton course={c.slug} lessons={published.map((l) => ({ slug: l.slug, title: l.title, minutes: l.durationMinutes }))} upcoming={upcoming} />
              {!c.isFree && c.enrollUrl && <a className="btn btn-primary btn-lg" href={c.enrollUrl} target="_blank" rel="noopener">Enrol {c.price}</a>}
              {c.sourceCodeUrl && <a className="btn btn-ghost btn-lg" href={c.sourceCodeUrl} target="_blank" rel="noopener">Source code</a>}
            </div>
            <CourseProgress course={c.slug} lessons={published.map((l) => l.slug)} />
          </div>
          <div className="card snapshot">
            {c.coverImage && <div className="course-top"><img src={img(c.coverImage, 1000)} alt="" width={1600} height={1000} /></div>}
            <div className="eyebrow">Course snapshot</div>
            <dl>
              <div><dt>Modules</dt><dd>{c.modules.length}</dd></div>
              <div><dt>Lessons out now</dt><dd>{published.length}{all.length > published.length ? ` of ${all.length}` : ""}</dd></div>
              {minutes > 0 && <div><dt>Time for these</dt><dd>{minutes} min</dd></div>}
              {c.hours > 0 && <div><dt>Full course</dt><dd>about {c.hours} hours</dd></div>}
              <div><dt>Level</dt><dd>{c.level}</dd></div>
              <div><dt>Cost</dt><dd>{c.isFree ? "Free" : c.price}</dd></div>
            </dl>
          </div>
        </div>
      </section>

      <div className="container course-body">
        <div>
          {c.descriptionHtml && <div className="prose" dangerouslySetInnerHTML={{ __html: c.descriptionHtml }} />}
          {c.modules.length > 0 && (
            <>
              <h2>Lessons</h2>
              <div className="curriculum">
                {c.modules.map((m, i) => (
                  <details key={m.id} className="module" open={i === 0 || m.lessons.some((l) => l.isPublished)}>
                    <summary>
                      <span className="num">{String(i + 1).padStart(2, "0")}</span>
                      <span><strong>{m.title}</strong>{m.description && <><br /><span className="muted small">{m.description}</span></>}</span>
                      <span className="muted small">{(() => { const n = m.lessons.filter((l) => l.isPublished).length, d = m.lessons.length - n; return `${n} ${n === 1 ? "lesson" : "lessons"}${d ? ` · ${d} draft${d === 1 ? "" : "s"} only you see` : ""}`; })()}</span>
                    </summary>
                    <ol>
                      {m.lessons.map((l) => (
                        <li key={l.id}>
                          {l.isPublished ? (
                            <>
                              <span className="lesson-row"><LessonLink course={c.slug} lesson={l.slug} title={l.title} after={before(l.id)} />{l.summary && <span className="muted small">{l.summary}</span>}</span>
                              {l.durationMinutes > 0 && <span className="muted small">{l.durationMinutes} min</span>}
                            </>
                          ) : <><span className="lesson-soon"><Link href={`/courses/${c.slug}/${l.slug}`}>{l.title}</Link></span><span className="soon-tag">Draft · only you see this</span></>}
                        </li>
                      ))}
                    </ol>
                  </details>
                ))}
              </div>
            </>
          )}

          {c.outcomes.length > 0 && <><h2>What you&apos;ll learn</h2><ul className="checks">{c.outcomes.map((o) => <li key={o}>{o}</li>)}</ul></>}
          {c.prerequisites.length > 0 && <><h2>Before you start</h2><ul className="bullets">{c.prerequisites.map((o) => <li key={o}>{o}</li>)}</ul></>}

          {c.testimonials.length > 0 && <><h2>What learners say</h2><div className="grid grid-2">{c.testimonials.map((t) => <Quote key={t.id} t={t} />)}</div></>}
          {c.faqs.length > 0 && <><h2>FAQ</h2><FaqList items={c.faqs} /></>}
        </div>
        <aside>
          <AuthorBox s={s} />
          {s.navNewsletter && (
            <div className="card side-sub" id="new-lessons">
              <strong>Get new lessons by email</strong>
              <p className="muted small">Be the first to know when a lesson goes live.</p>
              <SubscribeForm source={`course-${c.slug}`} />
            </div>
          )}
        </aside>
      </div>

      {c.others.length > 0 && (
        <section className="container section">
          <div className="section-head"><h2>More courses</h2></div>
          <div className="grid grid-2">{c.others.map((o) => <CourseCard key={o.id} c={o} />)}</div>
        </section>
      )}
    </>
  );
}
