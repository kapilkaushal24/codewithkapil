import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { getSite } from "@/lib/api";
import { SubscribeForm } from "@/components/SubscribeForm";

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSite();
  return pageMeta({ path: "/subscribe", title: `Subscribe to ${s.newsletterName}`, description: s.newsletterPitch, index: false });
}

export default async function Subscribe() {
  const { settings: s } = await getSite();
  return (
    <section className="container narrow page-head center">
      <h1>Subscribe to {s.newsletterName}</h1>
      <p className="lead">{s.newsletterPitch}</p>
      <SubscribeForm source="subscribe-page" />
    </section>
  );
}
