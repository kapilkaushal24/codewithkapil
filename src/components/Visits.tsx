"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Script from "next/script";
import { useEffect, useSyncExternalStore } from "react";

let lastCounted = "";

/** Counts a page view for the Visitors page in the admin panel. Uses no cookies and stores nothing in the browser. */
export function CountVisit() {
  const path = usePathname();
  useEffect(() => {
    // a short wait skips pages that were only passed through
    const t = setTimeout(() => {
      if (lastCounted === path) return;
      const first = !lastCounted;
      lastCounted = path;
      const body = { path, referrer: first ? document.referrer : "", utm: first ? new URLSearchParams(location.search).get("utm_source") ?? "" : "" };
      fetch("/api/visit", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => {});
    }, 800);
    return () => clearTimeout(t);
  }, [path]);
  return null;
}

const KEY = "cwk-consent";
const subscribe = (cb: () => void) => { addEventListener("cwk:consent", cb); return () => removeEventListener("cwk:consent", cb); };
const read = () => localStorage.getItem(KEY) ?? "";
function choose(v: "yes" | "no" | null) {
  if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY);
  dispatchEvent(new Event("cwk:consent"));
}

/** Google Analytics, only when an ID is set in Settings and only for visitors who accept. */
export function Analytics({ id }: { id: string }) {
  const choice = useSyncExternalStore(subscribe, read, () => "no");
  if (choice === "no") return null;
  if (choice === "yes") {
    return (
      <>
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
        <Script id="ga-start" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${id}');`}</Script>
      </>
    );
  }
  return (
    <div className="cookie" role="region" aria-label="Cookie choice">
      <span>Can I use Google Analytics cookies to see which articles help? <Link href="/privacy">Privacy</Link></span>
      <div className="row-gap">
        <button className="btn btn-sm btn-ghost" type="button" onClick={() => choose("no")}>Decline</button>
        <button className="btn btn-sm btn-ghost" type="button" onClick={() => choose("yes")}>Accept</button>
      </div>
    </div>
  );
}

/** On the privacy page: lets a visitor change their answer. The reload stops Analytics if it was running. */
export function ChangeConsent() {
  return <button className="btn btn-sm btn-ghost" type="button" onClick={() => { choose(null); location.reload(); }}>Change my cookie choice</button>;
}
