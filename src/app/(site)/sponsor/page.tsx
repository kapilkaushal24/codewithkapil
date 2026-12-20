import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { api, getSite } from "@/lib/api";
import type { Faq, Stat } from "@/lib/types";
import { FaqList, SectionHead } from "@/components/Bits";

interface SponsorPayload {
  introHtml: string; metrics: Stat[]; steps: string[]; logos: string[]; faqs: Faq[];
  packages: { id: number; name: string; price: string; description: string | null; features: string[]; highlight: boolean }[];
}

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSite();
  return pageMeta({ path: "/sponsor", title: "Reach .NET developers as a sponsor", description: `Put your developer tool in front of .NET, AI and cloud engineers: sponsor the ${s.newsletterName.replace(/^the /i, "")} newsletter or an article on ${s.siteName}.` });
}

export default async function Sponsor() {
  const [{ settings: s }, d] = await Promise.all([getSite(), api<SponsorPayload>("/api/sponsor")]);
  return (
    <>
      <section className="page-head container">
        <div className="eyebrow">Partner with {s.siteName}</div>
        <h1>Reach developers who build with <span className="serif">.NET, AI &amp; cloud</span></h1>
        <div className="lead prose" dangerouslySetInnerHTML={{ __html: d.introHtml }} />
        <div className="hero-cta">
          <a className="btn btn-primary" href="#packages">See placements</a>
          <Link className="btn btn-ghost" href="/contact?intent=Sponsorship">Get in touch</Link>
        </div>
      </section>
      {d.metrics.length > 0 && (
        <section className="container"><div className="stats">{d.metrics.map((m) => <div key={m.label} className="stat"><strong>{m.value}</strong><span>{m.label}</span></div>)}</div></section>
      )}
      {d.logos.length > 0 && (
        <section className="container section-tight"><div className="logos">{d.logos.map((l) => <img key={l} src={l} alt="Sponsor logo" />)}</div></section>
      )}
      <section className="container section" id="packages">
        <SectionHead num="01">Placements</SectionHead>
        <div className="grid grid-3">
          {d.packages.map((p) => (
            <div key={p.id} className={`card package${p.highlight ? " is-highlight" : ""}`}>
              {p.highlight && <span className="chip">Most popular</span>}
              <h3>{p.name}</h3>
              <div className="price">{p.price}</div>
              <p className="muted">{p.description}</p>
              <ul className="checks">{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
              <Link className={`btn ${p.highlight ? "btn-primary" : "btn-ghost"}`} href={`/contact?intent=Sponsorship&subject=${encodeURIComponent(p.name)}`}>Book this</Link>
            </div>
          ))}
        </div>
      </section>
      {d.steps.length > 0 && (
        <section className="container section">
          <SectionHead num="02">How it works</SectionHead>
          <div className="grid grid-4">{d.steps.map((st, i) => <div key={i} className="card step"><span className="num">{i + 1}</span><p>{st}</p></div>)}</div>
        </section>
      )}
      {d.faqs.length > 0 && (
        <section className="container section narrow"><SectionHead num="03">FAQ</SectionHead><FaqList items={d.faqs} /></section>
      )}
    </>
  );
}
