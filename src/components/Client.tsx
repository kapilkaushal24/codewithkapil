"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";

const noop = () => () => {};
const onCookieChange = (cb: () => void) => { addEventListener("cwk:cookie", cb); return () => removeEventListener("cwk:cookie", cb); };

export function CookieNotice() {
  // Hidden on the server; shown in the browser until the visitor dismisses it once.
  const dismissed = useSyncExternalStore(onCookieChange, () => localStorage.getItem("cwk-cookie") === "1", () => true);
  if (dismissed) return null;
  return (
    <div className="cookie">
      <span>This site only uses essential cookies (theme and progress are kept in your browser). <Link href="/privacy">Privacy</Link></span>
      <button className="btn btn-sm btn-primary" type="button" onClick={() => { localStorage.setItem("cwk-cookie", "1"); dispatchEvent(new Event("cwk:cookie")); }}>Got it</button>
    </div>
  );
}

export function CopyButton({ text, label = "Copy link", className = "btn btn-ghost btn-sm" }: { text: string; label?: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button className={className} type="button" onClick={async () => {
      await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500);
    }}>{copied ? "Copied!" : label}</button>
  );
}

/** A post-read share link that uses the address the reader actually sees. */
export function ShareLinks({ path, title, tipJar }: { path: string; title: string; tipJar?: string | null }) {
  const origin = useSyncExternalStore(noop, () => location.origin, () => "");
  const url = origin + path;
  const enc = encodeURIComponent(url);
  return (
    <div className="share">
      <span className="muted small">Share this article</span>
      <CopyButton text={url} />
      <a className="btn btn-ghost btn-sm" target="_blank" rel="noopener" href={`https://www.linkedin.com/sharing/share-offsite/?url=${enc}`}>LinkedIn</a>
      <a className="btn btn-ghost btn-sm" target="_blank" rel="noopener" href={`https://x.com/intent/post?url=${enc}&text=${encodeURIComponent(title)}`}>X</a>
      {tipJar && <a className="btn btn-ghost btn-sm" target="_blank" rel="noopener" href={tipJar}>☕ Buy me a coffee</a>}
    </div>
  );
}
