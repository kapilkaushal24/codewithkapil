import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { getSite } from "@/lib/api";
import { csv } from "@/lib/format";
import { BookCall, Social } from "@/components/Bits";
import { ContactForm } from "./ContactForm";

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSite();
  return pageMeta({ path: "/contact", title: `Contact ${s.authorName}`, description: `Get in touch with ${s.authorName} about sponsorships, collaborations, consulting, speaking, or a question on .NET, AI and cloud.` });
}

export default async function Contact({ searchParams }: PageProps<"/contact">) {
  const { intent, subject } = (await searchParams) as { intent?: string; subject?: string };
  const { settings: s } = await getSite();
  const intents = csv(s.contactIntents);
  return (
    <section className="container contact-grid">
      <div>
        <div className="eyebrow">Contact</div>
        <h1>Let&apos;s <span className="serif">talk.</span></h1>
        <p className="lead">Sponsorship, consulting, a collaboration idea or a topic you&apos;d like me to cover — I read every message.</p>
        <p className="muted">{s.contactResponseNote}</p>
        {s.contactEmail && <p>Prefer email? <a href={`mailto:${s.contactEmail}`}>{s.contactEmail}</a></p>}
        {s.topmateUrl && <p>Want to talk it through? <BookCall s={s} className="link-arrow" /></p>}
        <Social s={s} />
      </div>
      <div className="card form-card">
        <ContactForm intents={intents} intent={intents.includes(intent ?? "") ? intent! : intents[0] ?? ""} subject={subject ?? ""} />
      </div>
    </section>
  );
}
