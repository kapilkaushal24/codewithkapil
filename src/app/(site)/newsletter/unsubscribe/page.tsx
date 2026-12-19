import type { Metadata } from "next";
import Link from "next/link";
import { TokenAction } from "../confirm/TokenAction";

export const metadata: Metadata = { title: "Unsubscribe", robots: { index: false } };

export default async function Unsubscribe({ searchParams }: PageProps<"/newsletter/unsubscribe">) {
  const { token } = (await searchParams) as { token?: string };
  return (
    <section className="container narrow page-head center">
      <TokenAction
        endpoint="/api/newsletter/unsubscribe"
        token={token ?? ""}
        ok={<><h1>You&apos;ve been unsubscribed</h1><p className="lead">Sorry to see you go. You won&apos;t get any more emails.</p><p className="muted">Changed your mind? You can subscribe again any time from the <Link href="/newsletter">newsletter page</Link>.</p></>}
        failed={<><h1>Link not recognised</h1><p className="lead">This unsubscribe link isn&apos;t valid. If you keep getting emails, <Link href="/contact">let me know</Link>.</p></>}
      />
    </section>
  );
}
