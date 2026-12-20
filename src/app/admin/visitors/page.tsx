"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { adminFetch } from "@/lib/adminApi";
import { formatDate, number, plural } from "@/lib/format";

interface Named { name: string; visitors: number }
interface Report {
  days: number; views: number; visitors: number; before: { views: number; visitors: number };
  daily: { day: string; views: number; visitors: number }[];
  pages: { path: string; views: number; visitors: number }[];
  sources: Named[]; devices: Named[];
  siteUrl: string; verified: boolean; gaOn: boolean;
}

const RANGES = [7, 30, 90];

/** "▲ 12% on the 30 days before", or a plain sentence when there is nothing to compare with. */
function change(now: number, before: number, days: number) {
  if (!before) return `no visits counted in the ${days} days before`;
  const p = Math.round(((now - before) / before) * 100);
  return p === 0 ? `same as the ${days} days before` : `${p > 0 ? "▲" : "▼"} ${Math.abs(p)}% on the ${days} days before`;
}

function Bars({ title, rows, empty }: { title: string; rows: Named[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.visitors));
  return (
    <div className="card panel">
      <h2>{title}</h2>
      {rows.length === 0 ? <p className="muted small">{empty}</p> : (
        <ul className="rank">
          {rows.map((r) => (
            <li key={r.name}><span>{r.name}</span><strong>{number(r.visitors)}</strong><i style={{ width: `${(r.visitors * 100) / max}%` }} /></li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function VisitorsPage() {
  const [days, setDays] = useState(30);
  const [r, setR] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => { document.title = "Visitors · Admin"; }, []);
  useEffect(() => {
    let current = true;
    adminFetch<Report>(`/api/admin/visits?days=${days}`)
      .then((x) => { if (current) { setR(x); setFailed(false); } })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [days]);

  if (!r) return <p className="muted" role="status">{failed ? "The visitor numbers could not be loaded. Reload the page to try again." : "Loading…"}</p>;

  const max = Math.max(1, ...r.daily.map((d) => d.visitors));
  const shown = hover === null ? null : r.daily[hover];
  const home = r.siteUrl.replace(/\/+$/, "");

  return (
    <>
      <div className="admin-head">
        <h1>Visitors</h1>
        <div className="row-gap" role="group" aria-label="Period">
          {RANGES.map((n) => <button key={n} type="button" className={`btn btn-sm ${days === n ? "btn-primary" : "btn-ghost"}`} aria-pressed={days === n} onClick={() => { setHover(null); setDays(n); }}>{n} days</button>)}
        </div>
      </div>
      {failed && <div className="alert alert-error" role="status">The {days}-day numbers could not be loaded. Showing {r.days} days.</div>}

      <div className="kpis kpis-2">
        <div className="card kpi"><span>Daily visitors, added up</span><strong>{number(r.visitors)}</strong><em>{change(r.visitors, r.before.visitors, r.days)}</em></div>
        <div className="card kpi"><span>Pages viewed</span><strong>{number(r.views)}</strong><em>{change(r.views, r.before.views, r.days)}</em></div>
      </div>

      <div className="card panel">
        <div className="visit-head">
          <h2>Visitors per day</h2>
          <span className="muted small" aria-live="off">{shown ? `${formatDate(shown.day + "T00:00:00Z")}: ${plural(shown.visitors, "visitor")}, ${plural(shown.views, "page")}` : `Busiest day: ${plural(r.visitors ? max : 0, "visitor")}`}</span>
        </div>
        <div className="visit-chart" role="img" aria-label={`Visitors per day for the last ${r.days} days. The numbers are in the table below.`} onPointerLeave={() => setHover(null)}>
          {r.daily.map((d, i) => (
            <span key={d.day} className={hover === i ? "on" : undefined} onPointerEnter={() => setHover(i)} onPointerDown={() => setHover(i)}>
              <i style={{ height: d.visitors ? `${Math.max(3, (d.visitors * 100) / max)}%` : 0 }} />
            </span>
          ))}
        </div>
        <div className="visit-axis muted small"><span>{formatDate(r.daily[0].day + "T00:00:00Z")}</span><span>Today</span></div>
        <details className="visit-table">
          <summary>Show the numbers as a table</summary>
          <div className="table-wrap">
            <table className="admin-table">
              <thead><tr><th>Day</th><th className="right">Visitors</th><th className="right">Pages</th></tr></thead>
              <tbody>{[...r.daily].reverse().map((d) => <tr key={d.day}><td>{formatDate(d.day + "T00:00:00Z")}</td><td className="right">{d.visitors}</td><td className="right">{d.views}</td></tr>)}</tbody>
            </table>
          </div>
        </details>
      </div>

      <div className="admin-grid visit-grid">
        <div className="card panel">
          <h2>Most-visited pages</h2>
          {r.pages.length === 0 ? <p className="muted small">No visits yet. Open your site in a private window to see the first one appear.</p> : (
            <div className="table-wrap">
              <table className="admin-table">
                <thead><tr><th>Page</th><th className="right">Visitors</th><th className="right">Views</th></tr></thead>
                <tbody>{r.pages.map((p) => <tr key={p.path}><td><a href={p.path} target="_blank" rel="noopener">{p.path === "/" ? "Home page" : p.path}</a></td><td className="right">{p.visitors}</td><td className="right">{p.views}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </div>
        <div className="visit-side">
          <Bars title="Where they came from" rows={r.sources} empty="Google, LinkedIn and other sites show up here once someone arrives from them." />
          <Bars title="Device" rows={r.devices} empty="Nothing yet." />
        </div>
      </div>

      <div className="card panel visit-google">
        <h2>What people search on Google</h2>
        <p className="muted small">Only Google knows which searches show your site. It is free in Google Search Console, and needs your own Google account.</p>
        <ol>
          <li>Open <a href="https://search.google.com/search-console" target="_blank" rel="noopener">Google Search Console ↗</a> and add a property of the type “URL prefix”: <code>{home}/</code></li>
          <li>Choose “HTML tag”, copy the tag, and paste it in <Link href="/admin/content/settings/1#g-seo-footer">Settings → SEO &amp; footer</Link>. Save, wait a minute, then press Verify.{r.verified && <strong> ✓ A code is saved.</strong>}</li>
          <li>Open “Sitemaps” there and submit <code>{home}/sitemap.xml</code></li>
        </ol>
        <p className="muted small">Want Google Analytics as well? Paste its G- ID in the same settings. {r.gaOn ? "An ID is saved, so visitors are asked before it loads." : "It is optional: the numbers on this page work without it."}</p>
      </div>

      <p className="muted small">Counted without cookies. Someone who comes back on another day counts again, because visitors are never followed from day to day. Your own visits while signed in and known bots are left out. Days follow UTC time.</p>
    </>
  );
}
