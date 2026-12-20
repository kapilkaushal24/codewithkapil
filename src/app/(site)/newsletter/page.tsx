import { LogoMark } from "@/components/LogoMark";
import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import Link from "next/link";
import { api, getSite } from "@/lib/api";
import type { Faq, Freebie, IssueSummary } from "@/lib/types";
import { csv, formatDate, number, pairs } from "@/lib/format";
import { FaqList, FreebieCta, SectionHead, Steps } from "@/components/Bits";
import { SubscribeForm } from "@/components/SubscribeForm";

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSite();
  return pageMeta({ path: "/newsletter", title: `${s.newsletterName}: weekly .NET newsletter`, description: s.newsletterPitch });
}


export default async function Newsletter() {
  const [{ settings: s, counts }, data, freebies] = await Promise.all([getSite(), api<{ issues: IssueSummary[]; faqs: Faq[] }>("/api/newsletter"), api<Freebie[]>("/api/free")]);
  const freebie = freebies.find((f) => f.featured);
  const latest = data.issues[0];
  return (
    <>
      <section className="hero hero-compact">
        <div className="hero-glow" aria-hidden="true" />
        <div className="container hero-grid">
          <div id="subscribe">
            <div className="pill"><span className="dot" />{s.newsletterSchedule} · free</div>
            <h1 className="display">{s.newsletterName}</h1>
            <p className="lead">{s.newsletterPitch}</p>
            <SubscribeForm source="newsletter-page" />
            <p className="muted small">
              {s.showSubscriberCount && counts.subscribers > 0 && <>Join {number(counts.subscribers)} developers. </>}
              No spam. Unsubscribe with one click.
            </p>
          </div>
          {latest && (
            <div className="inbox card">
              <div className="inbox-bar"><LogoMark size={28} animate={false} /><div><strong>{s.authorName}</strong><br /><span className="muted small">{latest.subject}</span></div></div>
              <p>{latest.preview}</p>
              <Link className="link-arrow" href={`/newsletter/${latest.slug}`}>Read this issue →</Link>
            </div>
          )}
        </div>
      </section>

      <section className="container section">
        <SectionHead num="01">What&apos;s <span className="serif">inside</span> each issue</SectionHead>
        <Steps items={pairs(s.newsletterFormat)} />
        <div className="badges center" style={{ marginTop: "1.5rem" }}>{csv(s.newsletterTopics).map((t) => <span key={t} className="chip chip-soft">{t}</span>)}</div>
      </section>

      {freebie && <section className="container section-tight"><FreebieCta f={freebie} source="newsletter-download" /></section>}

      {data.issues.length > 0 && (
        <section className="container section narrow">
          <SectionHead num="02">Past <span className="serif">issues</span></SectionHead>
          <ul className="issue-list">
            {data.issues.map((i) => (
              <li key={i.id}><Link href={`/newsletter/${i.slug}`}><strong>{i.subject}</strong><span className="muted small">{formatDate(i.publishedAt)}</span></Link></li>
            ))}
          </ul>
        </section>
      )}

      {data.faqs.length > 0 && (
        <section className="container section narrow">
          <SectionHead num="03">Questions</SectionHead>
          <FaqList items={data.faqs} />
        </section>
      )}
      {s.navSponsor && (
        <section className="container section narrow center">
          <p className="muted">Want to reach these readers? <Link href="/sponsor">Sponsor an issue →</Link></p>
        </section>
      )}
    </>
  );
}
