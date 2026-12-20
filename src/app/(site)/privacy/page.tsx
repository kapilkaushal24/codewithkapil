import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { gaId } from "@/lib/ga";
import { ChangeConsent } from "@/components/Visits";
import Link from "next/link";
import { getSite } from "@/lib/api";

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSite();
  return pageMeta({ path: "/privacy", title: "Privacy", description: `What ${s.siteName} stores when you read, subscribe or send a message, what it never does with it, and how to have your data deleted.` });
}

export default async function Privacy() {
  const { settings: s } = await getSite();
  return (
    <article className="container narrow article">
      <h1>Privacy</h1>
      <div className="prose">
        <p>{s.siteName} keeps things simple:</p>
        <ul>
          <li><strong>Newsletter:</strong> your email (and name, if given) is stored only to send you the newsletter. Every email has a one-click unsubscribe link.</li>
          <li><strong>Contact form:</strong> what you send is stored so I can reply.</li>
          <li><strong>Visitor numbers:</strong> I count page views, the site a visit came from and the type of device, without cookies. Visits are grouped with a code that changes every day. Your IP address is used to make that code and is not saved with the visit.</li>
          {gaId(s)
            ? <li><strong>Cookies:</strong> Google Analytics cookies are used only if you accept them. Your theme choice and course progress are saved in your own browser. <ChangeConsent /></li>
            : <li><strong>Cookies:</strong> no advertising or third-party tracking cookies. Your theme choice and course progress are saved in your own browser.</li>}
          <li><strong>Your data is never sold.</strong> To have it deleted, <Link href="/contact">contact me</Link>.</li>
        </ul>
      </div>
    </article>
  );
}
