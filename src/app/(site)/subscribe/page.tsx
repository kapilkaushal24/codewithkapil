import type { Metadata } from "next";
import { getSite } from "@/lib/api";
import { SubscribeForm } from "@/components/SubscribeForm";

export const metadata: Metadata = { title: "Subscribe" };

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
