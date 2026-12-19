import type { Metadata } from "next";
import Link from "next/link";
import { getSite } from "@/lib/api";

export const metadata: Metadata = { title: "Privacy" };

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
          <li><strong>Cookies:</strong> no advertising or third-party tracking cookies. Your theme choice and course progress are saved in your own browser.</li>
          <li><strong>Your data is never sold.</strong> To have it deleted, <Link href="/contact">contact me</Link>.</li>
        </ul>
      </div>
    </article>
  );
}
