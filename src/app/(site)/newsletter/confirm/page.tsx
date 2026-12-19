import type { Metadata } from "next";
import Link from "next/link";
import { api } from "@/lib/api";
import type { Freebie } from "@/lib/types";
import { TokenAction } from "./TokenAction";

export const metadata: Metadata = { title: "Confirm your subscription", robots: { index: false } };

export default async function Confirm({ searchParams }: PageProps<"/newsletter/confirm">) {
  const { token, free } = (await searchParams) as { token?: string; free?: string };
  // the download this reader asked for when they signed up, if any
  const freebie = free ? (await api<Freebie[]>("/api/free")).find((f) => f.slug === free) : undefined;
  return (
    <section className="container narrow page-head center">
      <TokenAction
        endpoint="/api/newsletter/confirm"
        token={token ?? ""}
        free={freebie?.slug}
        ok={<><div className="big-emoji">🎉</div><h1>You&apos;re in!</h1><p className="lead">Your subscription is confirmed. Watch your inbox for the next issue.</p>{!freebie && <Link className="btn btn-primary" href="/blog">Start reading</Link>}</>}
        failed={<><h1>Link expired</h1><p className="lead">This confirmation link isn&apos;t valid any more. Please subscribe again.</p></>}
        retrySource="confirm-retry"
      />
    </section>
  );
}
