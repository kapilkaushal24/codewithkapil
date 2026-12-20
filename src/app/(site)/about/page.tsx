import type { Metadata } from "next";
import { absolute, pageMeta, personLd } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { img } from "@/lib/img";
import Link from "next/link";
import { api, getSite } from "@/lib/api";
import type { Faq, Stat, ToolGroup } from "@/lib/types";
import { lines } from "@/lib/format";
import { FaqList, BookCall, Social, Stats } from "@/components/Bits";

interface AboutPayload { timeline: { year: string; text: string }[]; toolkit: ToolGroup[]; html: string; stats: Stat[]; topics: { name: string; url: string }[]; faqs: Faq[] }

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSite();
  return pageMeta({ path: "/about", title: `About ${s.authorName}`, description: s.authorShortBio });
}

export default async function About() {
  const [{ settings: s }, d] = await Promise.all([getSite(), api<AboutPayload>("/api/about")]);
  const i = s.authorName.indexOf(" ");
  const [firstName, lastName] = i < 0 ? [s.authorName, ""] : [s.authorName.slice(0, i), s.authorName.slice(i + 1)];
  return (
    <>
      <JsonLd items={[{ "@type": "ProfilePage", url: absolute(s, "/about"), mainEntity: personLd(s) }]} />
      <section className="container about-hero">
        {s.authorPhoto && <img className="about-photo" src={img(s.authorPhoto, 900)} alt={s.authorName} />}
        <div>
          <div className="eyebrow">About</div>
          <h1>{firstName}{lastName && <><br /><span className="serif">{lastName}</span></>}</h1>
          <p className="lead">{s.authorTitle}{s.location ? ` · ${s.location}` : ""}</p>
          <div className="badges">{lines(s.authorBadges).map((b) => <span key={b} className="chip chip-soft">{b}</span>)}</div>
          <div className="row-gap" style={{ marginTop: "1rem" }}><BookCall s={s} className="btn btn-primary" /><Social s={s} /></div>
        </div>
      </section>
      {d.stats.length > 0 && <section className="container"><Stats items={d.stats} /></section>}
      <section className="container section narrow"><div className="prose" dangerouslySetInnerHTML={{ __html: d.html }} /></section>
      {d.timeline.length > 0 && (
        <section className="container section narrow">
          <div className="section-head"><h2>The <span className="serif">journey</span> so far</h2></div>
          <ol className="timeline">{d.timeline.map((t) => <li key={t.year + t.text}><span className="year">{t.year}</span><p>{t.text}</p></li>)}</ol>
        </section>
      )}
      {d.toolkit.length > 0 && (
        <section className="container section">
          <div className="section-head"><h2>My <span className="serif">AI toolkit</span></h2><Link className="link-arrow" href="/resources">All tools →</Link></div>
          <p className="muted" style={{ marginBottom: "1.25rem" }}>The open-source tools I use to write, record, animate and ship content.</p>
          {d.toolkit.map((g) => (
            <div key={g.name} className="toolkit-group">
              <h3 className="eyebrow">{g.name}</h3>
              <div className="toolkit-chips">{g.items.map((t) => <a key={t.id} className="chip chip-soft" href={t.url ?? "#"} target="_blank" rel="noopener" title={t.description ?? undefined}>{t.icon} {t.name}</a>)}</div>
            </div>
          ))}
        </section>
      )}
      {d.topics.length > 0 && (
        <section className="container section">
          <div className="section-head"><h2>Topics I write about</h2></div>
          <div className="grid grid-4">{d.topics.map((t) => <Link key={t.name} className="card topic" href={t.url}>{t.name} →</Link>)}</div>
        </section>
      )}
      {d.faqs.length > 0 && <section className="container section narrow"><FaqList items={d.faqs} /></section>}
      <section className="container section">
        <div className="cta-band">
          <div><h2>Let&apos;s build <span className="serif">something</span></h2><p>Sponsorships, collaborations, consulting or just a hello.</p></div>
          <div className="row-gap">
            <Link className="btn btn-primary" href="/contact">Contact me</Link>
            {s.navNewsletter && <Link className="btn btn-ghost" href="/newsletter">Join the newsletter</Link>}
          </div>
        </div>
      </section>
    </>
  );
}
