import type { Metadata } from "next";
import { pageMeta, personLd, websiteLd } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { img } from "@/lib/img";
import Link from "next/link";
import { api, getSite } from "@/lib/api";
import type { HomePayload } from "@/lib/types";
import { csv, formatDate, lines, number, pairs } from "@/lib/format";
import { FreebieCta, ProjectCard, Quote, BookCall, Social, Stamp } from "@/components/Bits";
import { HomeFx } from "@/components/HomeFx";
import { IndexList } from "@/components/IndexList";
import { LogoMark } from "@/components/LogoMark";
import { SubscribeForm } from "@/components/SubscribeForm";

/** A section heading in the house style: mono kicker, big title, optional note and link. */
function Head({ kicker, children, note, link }: { kicker: string; children: React.ReactNode; note?: string; link?: { href: string; label: string } }) {
  return (
    <header className="sheet-head">
      <div>
        <div className="kicker"><span className="dot" />{kicker}</div>
        <h2>{children}</h2>
      </div>
      {(note || link) && (
        <div className="sheet-head-side">
          {note && <p>{note}</p>}
          {link && <Link className="pill-link" href={link.href}>{link.label} <span className="arr">→</span></Link>}
        </div>
      )}
    </header>
  );
}

export const generateMetadata = (): Promise<Metadata> => pageMeta({ path: "/" });

export default async function Home() {
  const [{ settings: s, counts, stats }, home] = await Promise.all([getSite(), api<HomePayload>("/api/home")]);
  const first = s.authorName.split(" ")[0];
  const topics = [...new Map([...csv(s.newsletterTopics), ...csv(s.aboutTopics)].map((t) => [t.toLowerCase(), t])).values()];
  const words = s.heroHeadline.split(" ").filter(Boolean);
  const latest = home.spotlight ?? home.recent[0];
  const posts = [home.spotlight, ...home.recent].filter((p): p is NonNullable<typeof p> => !!p).slice(0, 6);
  const format = pairs(s.newsletterFormat);

  return (
    <div className="home">
      <JsonLd items={[websiteLd(s), personLd(s)]} />
      <HomeFx />
      {/* ── 1 · Hero ─────────────────────────────────────────── */}
      <section className="sheet sheet-base hero2">
        <div className="hero2-grid" aria-hidden="true" />
        <div className="hero2-spot" aria-hidden="true" />
        <div className="hero2-glow" aria-hidden="true" />
        <div className="container hero2-inner">
          {s.heroEyebrow && <div className="pill"><span className="dot" />{s.heroEyebrow}</div>}
          <h1 className="mega" aria-label={`${s.heroHeadline} ${s.heroHighlight}`}>
            {words.map((w, i) => (
              <span key={i} className="w" style={{ "--i": i } as React.CSSProperties} aria-hidden="true">
                {[...w].map((c, j) => <span key={j} className="ch">{c}</span>)}
                {i === 0 && s.authorPhoto && <span className="face" data-cursor="Hi!"><img src={img(s.authorPhoto, 320)} alt="" /></span>}
              </span>
            ))}{" "}
            <span className="w serif hl" style={{ "--i": words.length } as React.CSSProperties} aria-hidden="true">{s.heroHighlight}</span>
          </h1>
          <p className="hero2-lead">{s.heroSubheadline}</p>
          {s.navNewsletter ? (
            <div className="hero2-sub">
              <SubscribeForm source="home-hero" />
              <p>
                {s.showSubscriberCount && counts.subscribers > 0 ? <>Join <strong>{number(counts.subscribers)}</strong> developers · </> : null}
                <strong>{s.newsletterName}</strong> · {s.newsletterSchedule.toLowerCase()} · free
              </p>
            </div>
          ) : (
            <div className="row-gap center">
              <Link className="btn btn-primary btn-lg" href={s.heroPrimaryUrl}>{s.heroPrimaryText} <span className="arr">→</span></Link>
              <Link className="btn btn-ghost btn-lg" href={s.heroSecondaryUrl}>{s.heroSecondaryText}</Link>
            </div>
          )}
          {latest && (
            <Link className="ticker" href={`/blog/${latest.slug}`}>
              <span className="ticker-tag">Latest</span>
              <span className="ticker-title">{latest.title}</span>
              <span className="ticker-meta">{formatDate(latest.publishedAt)} · {latest.readMinutes} min</span>
              <span className="arr">→</span>
            </Link>
          )}
        </div>

        {stats.length > 0 && (
          <div className="container">
            <dl className="numerals">
              {stats.map((x) => <div key={x.label}><dt>{x.label}</dt><dd data-count>{x.value}</dd></div>)}
            </dl>
          </div>
        )}
      </section>

      {/* ── 2 · About (paper) ─────────────────────────────────── */}
      <section className="sheet sheet-alt">
        <div className="container about2">
          <figure className="about2-photo">
            {s.authorPhoto && <img src={img(s.authorPhoto, 900)} alt={s.authorName} loading="lazy" />}
            <Stamp text={`${s.siteName} · .NET · AI · Cloud`} center="K" />
            <figcaption><strong>{s.authorName}</strong><span>{s.authorTitle}{s.location ? ` · ${s.location}` : ""}</span></figcaption>
          </figure>
          <div className="about2-copy">
            <div className="kicker"><span className="dot" />The person behind the code</div>
            <p className="statement">Hi, I&apos;m {first}. I build things with <span className="serif">.NET</span> and write down what I learn, so you can ship it <span className="serif">faster</span>.</p>
            <p className="about2-bio">{s.authorShortBio}</p>
            <ul className="creds">
              {lines(s.authorBadges).map((b, i) => <li key={b}><span>{String(i + 1).padStart(2, "0")}</span>{b}</li>)}
            </ul>
            <div className="row-gap">
              <Link className="btn btn-dark" href="/about">More about me <span className="arr">→</span></Link>
              <Link className="btn btn-line" href="/contact">Work with me</Link>
              <BookCall s={s} />
              <Social s={s} />
            </div>
          </div>
        </div>

        {topics.length > 0 && (
          <div className="mega-marquee" aria-hidden="true">
            <div className="mega-track">{[...topics, ...topics].map((t, i) => <span key={i} className={i % 2 ? "outline" : undefined}>{t}</span>)}</div>
          </div>
        )}
      </section>

      {/* ── 3 · Courses (ink) ─────────────────────────────────── */}
      {home.courses.length > 0 && s.navCourses && (
        <section className="sheet sheet-base">
          <div className="container">
            <Head kicker="Free courses" note="Article-style lessons with the source code, built step by step from the first line to production." link={{ href: "/courses", label: "All courses" }}>
              Learn by <span className="serif">building</span>
            </Head>
            <IndexList rows={home.courses.map((c) => ({
              href: c.status === "ComingSoon" ? "/courses" : `/courses/${c.slug}`,
              title: c.title, kicker: c.techTag, text: c.summary, image: c.coverImage,
              badge: c.status === "ComingSoon" ? "Coming soon" : c.isFree ? "Free" : c.price,
              meta: [c.plannedLessons > c.lessons ? `${c.lessons}/${c.plannedLessons} lessons` : `${c.lessons} lessons`, c.level, ...(c.hours > 0 ? [`${c.hours}+ h`] : [])],
            }))} />
          </div>
        </section>
      )}

      {/* ── 4 · Articles (paper) ──────────────────────────────── */}
      <section className="sheet sheet-alt">
        <div className="container">
          <Head kicker="From the blog" note="Every article comes from real work, with code you can run and the trade-offs I hit." link={{ href: "/blog", label: `All ${counts.posts} articles` }}>
            Latest <span className="serif">articles</span>
          </Head>
          <IndexList rows={posts.map((p) => ({
            href: `/blog/${p.slug}`, title: p.title, kicker: p.category?.name, image: p.coverImage,
            meta: [formatDate(p.publishedAt), `${p.readMinutes} min read`],
          }))} />
          <div className="topic-row">
            {[...new Map(posts.filter((p) => p.category).map((p) => [p.category!.slug, p.category!])).values()].map((c) => (
              <Link key={c.slug} className="chip chip-soft" href={`/topics/${c.slug}`}>{c.name}</Link>
            ))}
            <Link className="chip chip-soft" href="/categories">All topics →</Link>
          </div>
        </div>
      </section>

      {/* ── 5 · Built in public (ink) ─────────────────────────── */}
      {((s.showProjectsOnHome && s.navProjects && home.projects.length > 0) || (s.showToolsOnHome && home.tools.length > 0) || (s.showInterviewOnHome && s.navInterview && home.interview.questions > 0)) && (
        <section className="sheet sheet-base">
          <div className="container">
            {s.showProjectsOnHome && s.navProjects && home.projects.length > 0 && (
              <>
                <Head kicker="Projects" note="Open-source kits and things I build in public." link={{ href: "/projects", label: "All projects" }}>
                  Built in <span className="serif">public</span>
                </Head>
                <div className="grid grid-3">{home.projects.map((p) => <ProjectCard key={p.id} p={p} />)}</div>
              </>
            )}

            {s.showInterviewOnHome && s.navInterview && home.interview.questions > 0 && (
              <Link className="quiz-banner" href="/interview">
                <span className="quiz-banner-num">{home.interview.questions}</span>
                <span>
                  <span className="kicker"><span className="dot" />Free interview prep</span>
                  <strong>Ready for your next <span className="serif">interview?</span></strong>
                  <span className="muted">{home.interview.questions} questions across {home.interview.topics} topics, with explanations and a learning path.</span>
                </span>
                <span className="btn btn-primary">Start the quiz <span className="arr">→</span></span>
              </Link>
            )}

            {s.showToolsOnHome && home.tools.length > 0 && (
              <div className="toolbelt">
                <Head kicker="Toolkit" link={{ href: "/resources", label: `All ${home.toolCount} tools` }}>The <span className="serif">tools</span> I create with</Head>
                <div className="toolbelt-grid">
                  {home.tools.map((t) => (
                    <a key={t.id} className="tool-tile" href={t.url ?? "#"} target="_blank" rel="noopener">
                      <span className="tool-icon">{t.icon}</span>
                      <strong>{t.name}</strong>
                      <span>{t.category}</span>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── 6 · Free download, kind words, why free (paper) ───── */}
      {((home.freebie && s.navNewsletter) || (s.showTestimonials && home.testimonials.length > 0) || (s.showWhyFree && s.whyFreeText)) && (
        <section className="sheet sheet-alt">
          <div className="container">
            {home.freebie && s.navNewsletter && <FreebieCta f={home.freebie} source="home-download" />}
            {s.showTestimonials && home.testimonials.length > 0 && (
              <div style={{ marginTop: "clamp(3rem,7vw,6rem)" }}>
                <Head kicker="Readers">Kind <span className="serif">words</span></Head>
                <div className="grid grid-3">{home.testimonials.map((t) => <Quote key={t.id} t={t} />)}</div>
              </div>
            )}
            {s.showWhyFree && s.whyFreeText && (
              <blockquote className="manifesto">
                <span className="kicker"><span className="dot" />{s.whyFreeTitle}</span>
                <p>{s.whyFreeText.split(/\s+/).map((w, i) => <span key={i} className="lw">{w} </span>)}</p>
                <cite>— {s.authorName}</cite>
              </blockquote>
            )}
          </div>
        </section>
      )}

      {/* ── 7 · Newsletter (ink) ──────────────────────────────── */}
      {s.navNewsletter && (
        <section className="sheet sheet-base sheet-last">
          <div className="container finale">
            <LogoMark size={88} className="finale-mark" />
            <div className="kicker"><span className="dot" />{s.newsletterName} · {s.newsletterSchedule}</div>
            <h2 className="mega mega-sm">One email. Every week. <span className="serif hl">Zero fluff.</span></h2>
            <p className="hero2-lead">{s.newsletterPitch}</p>
            <div className="hero2-sub"><SubscribeForm source="home-band" /><p>No spam. One-click unsubscribe.</p></div>
            {format.length > 0 && (
              <ol className="issue-anatomy">
                {format.map((x, i) => <li key={x.title}><span>{String(i + 1).padStart(2, "0")}</span><strong>{x.title}</strong><em>{x.text}</em></li>)}
              </ol>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
