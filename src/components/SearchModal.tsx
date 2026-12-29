"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { startNavProgress } from "./NavProgress";

interface Hit { type: string; title: string; url: string; meta: string }

/** Site search, opened with Ctrl/Cmd + K or the search button in the header. */
export function SearchModal() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [result, setResult] = useState<{ term: string; hits: Hit[] } | null>(null);
  const [sel, setSel] = useState(-1);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    const show = () => { setOpen(true); setQ(""); setSel(-1); };
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setOpen((o) => { if (!o) setQ(""); return !o; }); }
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("cwk:search", show);
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("cwk:search", show); window.removeEventListener("keydown", onKey); };
  }, []);

  useEffect(() => { if (open) setTimeout(() => input.current?.focus(), 10); }, [open]);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        setResult({ term, hits: await res.json() }); setSel(-1);
      } catch { /* aborted */ }
    }, 180);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  const go = (url: string) => { setOpen(false); startNavProgress(url); router.push(url); };

  const term = q.trim();
  const hits = result && result.term === term ? result.hits : null;

  const onKey = (e: React.KeyboardEvent) => {
    if (!hits?.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setSel((s) => Math.max(0, Math.min(hits.length - 1, s + (e.key === "ArrowDown" ? 1 : -1))));
    }
    if (e.key === "Enter" && hits[sel]) go(hits[sel].url);
  };

  if (!open) return null;
  return (
    <div className="search-modal">
      <div className="search-backdrop" onClick={() => setOpen(false)} />
      <div className="search-panel" role="dialog" aria-modal="true" aria-label="Search">
        <div className="search-input-row">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          <input ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey}
            placeholder="Search articles, courses and lessons…" autoComplete="off" aria-label="Search" />
          <kbd onClick={() => setOpen(false)}>Esc</kbd>
        </div>
        <div className="search-results">
          {term.length < 2 ? <p className="muted small">Try “AOT”, “Docker”, “Minimal APIs” or “AI”.</p>
            : hits === null ? <p className="muted small">Searching…</p>
            : hits.length === 0 ? (
              <p className="muted small">No results for “{term}”. <a href={`/blog?q=${encodeURIComponent(term)}`} onClick={(e) => { e.preventDefault(); go(`/blog?q=${encodeURIComponent(term)}`); }}>Search full text →</a></p>
            ) : hits.map((h, i) => (
              <a key={h.url} href={h.url} className={i === sel ? "sel" : undefined} onClick={(e) => { e.preventDefault(); go(h.url); }}>
                <span className="t">{h.type}{h.meta ? ` · ${h.meta}` : ""}</span>
                <strong>{h.title}</strong>
              </a>
            ))}
        </div>
      </div>
    </div>
  );
}
