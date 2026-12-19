import type { Metadata } from "next";
import Link from "next/link";
import { api, getSite } from "@/lib/api";
import type { Faq, Stat } from "@/lib/types";
import { lines } from "@/lib/format";
import { FaqList, Social, Stats } from "@/components/Bits";

interface AboutPayload { html: string; stats: Stat[]; topics: { name: string; url: string }[]; faqs: Faq[] }

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSite();
  return { title: "About", description: s.authorShortBio };
}

export default async function About() {
  const [{ settings: s }, d] = await Promise.all([getSite(), api<AboutPayload>("/api/about")]);
  const i = s.authorName.indexOf(" ");
  const [firstName, lastName] = i < 0 ? [s.authorName, ""] : [s.authorName.slice(0, i), s.authorName.slice(i + 1)];
  return (
    <>
      <section className="container about-hero">
        {s.authorPhoto && <img className="about-photo" src={s.authorPhoto} alt={s.authorName} />}
        <div>
          <div className="eyebrow">About</div>
          <h1>{firstName}{lastName && <><br /><span className="serif">{lastName}</span></>}</h1>
          <p className="lead">{s.authorTitle}{s.location ? ` · ${s.location}` : ""}</p>
          <div className="badges">{lines(s.authorBadges).map((b) => <span key={b} className="chip chip-soft">{b}</span>)}</div>
          <Social s={s} />
        </div>
      </section>
      {d.stats.length > 0 && <section className="container"><Stats items={d.stats} /></section>}
      <section className="container section narrow"><div className="prose" dangerouslySetInnerHTML={{ __html: d.html }} /></section>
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
