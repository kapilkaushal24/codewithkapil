import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { api, getSite } from "@/lib/api";
import type { Freebie } from "@/lib/types";
import { FreebieCta } from "@/components/Bits";
import { number } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/free/[slug]">): Promise<Metadata> {
  const f = await api<Freebie>(`/api/free/${(await params).slug}`);
  return pageMeta({ path: `/free/${f.slug}`, title: f.title, description: f.summary, image: f.coverImage });
}

export default async function FreePage({ params }: PageProps<"/free/[slug]">) {
  const { slug } = await params;
  const [{ settings: s, counts }, f] = await Promise.all([getSite(), api<Freebie>(`/api/free/${slug}`)]);
  return (
    <section className="container section-tight" style={{ paddingTop: "clamp(2rem,5vw,4rem)" }}>
      <FreebieCta f={f} source={`free-page`} heading="h1" />
      {s.showSubscriberCount && counts.subscribers > 0 && <p className="center muted small" style={{ marginTop: "1rem" }}>Join {number(counts.subscribers)} developers who read {s.newsletterName}.</p>}
    </section>
  );
}
