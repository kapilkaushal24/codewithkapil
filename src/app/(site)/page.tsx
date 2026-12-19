import Link from "next/link";
import { api, getSite } from "@/lib/api";
import type { HomePayload } from "@/lib/types";
import { csv, formatDate, lines, number } from "@/lib/format";
import { CourseCard, PostCard, Quote, SectionHead, Social, Stats, ToolCard } from "@/components/Bits";
import { SubscribeForm } from "@/components/SubscribeForm";

const CODE = `var builder = WebApplication.CreateBuilder(args);

// one abstraction, any model
builder.Services.AddChatClient(ai);

var app = builder.Build();

app.MapGet("/learn", () => new[]
{
    ".NET 10", "AI", "Azure", "DevOps"
});

app.Run(); // ship it 🚀`;

export default async function Home() {
  const [{ settings: s, counts, stats }, home] = await Promise.all([getSite(), api<HomePayload>("/api/home")]);
  const first = s.authorName.split(" ")[0];
  const topics = [...new Map([...csv(s.newsletterTopics), ...csv(s.aboutTopics)].map((t) => [t.toLowerCase(), t])).values()];
  let n = 0;
  const next = () => String(++n).padStart(2, "0");
  const sp = home.spotlight;

  return (
    <>
      <section className="hero">
        <div className="hero-glow" aria-hidden="true" />
        <div className="container hero-grid">
          <div>
            {s.heroEyebrow && <div className="pill"><span className="dot" />{s.heroEyebrow}</div>}
            <h1 className="display">{s.heroHeadline} <span className="grad">{s.heroHighlight}</span></h1>
            <p className="lead">{s.heroSubheadline}</p>
            <div className="hero-cta">
              <Link className="btn btn-primary btn-lg" href={s.heroPrimaryUrl}>{s.heroPrimaryText} <span className="arr">→</span></Link>
              <Link className="btn btn-ghost btn-lg" href={s.heroSecondaryUrl}>{s.heroSecondaryText}</Link>
            </div>
            {s.navNewsletter && (
              <div className="hero-sub">
                <SubscribeForm source="home-hero" />
                <p className="muted">
                  {s.showSubscriberCount && counts.subscribers > 0 ? <>Join <strong>{number(counts.subscribers)}</strong> developers reading </> : "Get "}
                  <strong>{s.newsletterName}</strong> · {s.newsletterSchedule.toLowerCase()} · free
                </p>
              </div>
            )}
          </div>
          <div className="hero-card">
            <div className="float-chip a"><span className="ico">⚡</span><div><b>Native AOT</b><span>faster cold starts</span></div></div>
            <div className="code-window">
              <div className="code-bar"><span /><span /><span /><em>Program.cs</em><em>learn.http</em></div>
              <pre><code className="language-csharp">{CODE}</code></pre>
            </div>
            <div className="float-chip b"><span className="ico">✦</span><div><b>{counts.posts} articles</b><span>written from real work</span></div></div>
            <div className="hero-author">
              {s.authorPhoto && <img src={s.authorPhoto} alt={s.authorName} />}
              <div><strong>{s.authorName}</strong><span className="muted small">{s.authorTitle}</span></div>
              {s.location && <span className="handle"><span className="dot" />{s.location}</span>}
            </div>
          </div>
        </div>
      </section>

      {topics.length > 0 && (
        <div className="marquee" aria-hidden="true">
          <div className="marquee-track">{[...topics, ...topics].map((t, i) => <span key={i}>{t}</span>)}</div>
        </div>
      )}

      {stats.length > 0 && <section className="container" style={{ marginTop: "clamp(3rem,6vw,5rem)" }}><Stats items={stats} /></section>}

      {sp && (
        <section className="container section">
          <SectionHead num={next()}>Latest <span className="serif">deep dive</span></SectionHead>
          <Link className="spotlight card" href={`/blog/${sp.slug}`}>
            {sp.coverImage && <img src={sp.coverImage} alt="" />}
            <div className="spotlight-body">
              <div className="meta">
                {sp.category && <span className="chip" style={{ "--chip": sp.category.color } as React.CSSProperties}>{sp.category.name}</span>}
                <span>{formatDate(sp.publishedAt)}</span><span>·</span><span>{sp.readMinutes} min read</span>
              </div>
              <h3>{sp.title}</h3>
              <p>{sp.excerpt}</p>
              <span className="link-arrow">Read the article →</span>
            </div>
          </Link>
        </section>
      )}

      {home.courses.length > 0 && s.navCourses && (
        <section className="container section">
          <SectionHead num={next()} link={{ href: "/courses", label: "All courses →" }}>Learn by <span className="serif">building</span></SectionHead>
          <div className={home.courses.length >= 3 ? "bento" : "grid grid-2"}>
            {home.courses.map((c) => <CourseCard key={c.id} c={c} />)}
          </div>
        </section>
      )}

      <section className="container section">
        <SectionHead num={next()} link={{ href: "/blog", label: `All ${counts.posts} articles →` }}>Fresh from the <span className="serif">blog</span></SectionHead>
        <div className="grid grid-3">{home.recent.map((p) => <PostCard key={p.id} p={p} />)}</div>
      </section>

      <section className="container section">
        <div className="about-strip card">
          {s.authorPhoto && <img src={s.authorPhoto} alt={s.authorName} />}
          <div>
            <div className="eyebrow">The person behind the code</div>
            <h2>Hi, I&apos;m {first}. I build things with <span className="serif">.NET</span> — and write down what I learn.</h2>
            <p>{s.authorShortBio}</p>
            <div className="badges">{lines(s.authorBadges).map((b) => <span key={b} className="chip chip-soft">{b}</span>)}</div>
            <div className="row-gap">
              <Link className="btn btn-primary btn-sm" href="/about">More about me <span className="arr">→</span></Link>
              <Link className="btn btn-ghost btn-sm" href="/contact">Work with me</Link>
            </div>
            <Social s={s} />
          </div>
        </div>
      </section>

      {s.showToolsOnHome && home.tools.length > 0 && (
        <section className="container section">
          <SectionHead num={next()} link={{ href: "/resources", label: "All resources →" }}>The <span className="serif">toolkit</span> I create with</SectionHead>
          <div className="grid grid-3">{home.tools.map((t) => <ToolCard key={t.id} t={t} />)}</div>
        </section>
      )}

      {s.showTestimonials && home.testimonials.length > 0 && (
        <section className="container section">
          <SectionHead num={next()}>Kind <span className="serif">words</span></SectionHead>
          <div className="grid grid-3">{home.testimonials.map((t) => <Quote key={t.id} t={t} />)}</div>
        </section>
      )}

      {s.navNewsletter && (
        <section className="container section">
          <div className="cta-band">
            <div>
              <div className="eyebrow">{s.newsletterName} · {s.newsletterSchedule}</div>
              <h2>One email. Every week. <span className="serif">Zero fluff.</span></h2>
              <p>{s.newsletterPitch}</p>
              <div className="badges">{csv(s.newsletterTopics).slice(0, 6).map((t) => <span key={t} className="chip chip-soft">{t}</span>)}</div>
            </div>
            <div>
              <SubscribeForm source="home-band" />
              <p className="small" style={{ marginTop: ".9rem" }}>No spam. One-click unsubscribe.</p>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
