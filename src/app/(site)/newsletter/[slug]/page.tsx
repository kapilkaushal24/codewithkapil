import type { Metadata } from "next";
import { absolute, crumbsLd, pageMeta, personLd, shareImage } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import Link from "next/link";
import { cache } from "react";
import { api, getSite } from "@/lib/api";
import type { IssueDetail } from "@/lib/types";
import { formatDate } from "@/lib/format";
import { NEWSLETTER_COVER } from "@/lib/covers";
import { CtaCompact, IssueCover } from "@/components/Bits";

const getIssue = cache((slug: string) => api<IssueDetail>(`/api/newsletter/${encodeURIComponent(slug)}`));

export async function generateMetadata({ params }: PageProps<"/newsletter/[slug]">): Promise<Metadata> {
  const i = await getIssue((await params).slug);
  const { settings: s } = await getSite();
  return pageMeta({ path: `/newsletter/${i.slug}`, title: i.subject, description: i.preview, image: NEWSLETTER_COVER, article: i.publishedAt ? { published: i.publishedAt } : undefined, more: `An issue of ${s.newsletterName}, the weekly .NET, AI and cloud newsletter.` });
}

export default async function Issue({ params }: PageProps<"/newsletter/[slug]">) {
  const { slug } = await params;
  const [{ settings: s }, i] = await Promise.all([getSite(), getIssue(slug)]);
  const url = absolute(s, `/newsletter/${i.slug}`);
  const ld = {
    "@type": "BlogPosting", headline: i.subject, description: i.preview || undefined, inLanguage: "en", url, mainEntityOfPage: url,
    datePublished: i.publishedAt || undefined, image: [absolute(s, shareImage(NEWSLETTER_COVER))],
    author: personLd(s), publisher: { "@id": absolute(s, "/about#person") }, isPartOf: { "@id": absolute(s, "/#website") },
  };
  return (
    <article className="container narrow article">
      <JsonLd items={[ld, crumbsLd(s, [[s.newsletterName, "/newsletter"], [i.subject, `/newsletter/${i.slug}`]])]} />
      <nav className="crumbs small"><Link href="/newsletter">{s.newsletterName}</Link><span>/</span><span>{formatDate(i.publishedAt)}</span></nav>
      <h1>{i.subject}</h1>
      <IssueCover subject={i.subject} width={1600} eager />
      <div className="prose" dangerouslySetInnerHTML={{ __html: i.html }} />
      <CtaCompact title="Get the next issue in your inbox" text={`${s.newsletterSchedule}. Free.`} source={`issue-${i.slug}`} />
    </article>
  );
}
