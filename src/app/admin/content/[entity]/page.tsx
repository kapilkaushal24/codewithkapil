"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { adminFetch } from "@/lib/adminApi";
import { useAdmin } from "../../AdminShell";

interface ListPayload { items: { id: number; cells: Record<string, string> }[]; total: number; page: number; pages: number }

export default function ListPage() {
  const { entity } = useParams<{ entity: string }>();
  const search = useSearchParams();
  const router = useRouter();
  const { schema } = useAdmin();
  const et = schema.find((e) => e.key === entity);
  const q = search.get("q") ?? "";
  const page = Number(search.get("page") ?? 1);
  const key = `${entity}?${q}&${page}`;
  const [loaded, setLoaded] = useState<{ key: string; data: ListPayload } | null>(null);
  const data = loaded?.key === key ? loaded.data : null;

  useEffect(() => {
    if (entity === "settings") { router.replace("/admin/content/settings/1"); return; }
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (page > 1) p.set("page", String(page));
    adminFetch<ListPayload>(`/api/admin/content/${entity}?${p}`).then((d) => setLoaded({ key, data: d })).catch(() => {});
  }, [entity, q, page, key, router]);

  useEffect(() => { if (et) document.title = `${et.title} · Admin`; }, [et]);

  if (!et) return <div className="card empty"><h3>Unknown content type</h3><Link href="/admin">Back to the dashboard</Link></div>;
  const cols = et.fields.filter((f) => f.list);
  const go = (next: { q?: string; page?: number }) => {
    const p = new URLSearchParams();
    const nq = next.q ?? q, np = next.page ?? 1;
    if (nq) p.set("q", nq);
    if (np > 1) p.set("page", String(np));
    router.push(`/admin/content/${entity}${p.size ? `?${p}` : ""}`);
  };

  return (
    <>
      <div className="admin-head">
        <h1>{et.icon} {et.title} <span className="muted small">{data?.total ?? ""}</span></h1>
        <div className="row-gap">
          {et.key === "subscribers" && <a className="btn btn-ghost btn-sm" href="/api/admin/subscribers.csv">Export CSV ↓</a>}
          {et.canCreate && <Link className="btn btn-primary btn-sm" href={`/admin/content/${et.key}/new`}>+ New {et.singular}</Link>}
        </div>
      </div>
      {et.hint && <p className="muted">{et.hint}</p>}
      <form className="admin-search" onSubmit={(e) => { e.preventDefault(); go({ q: String(new FormData(e.currentTarget).get("q") ?? "") }); }}>
        <input key={q} type="search" name="q" defaultValue={q} placeholder={`Search ${et.title.toLowerCase()}…`} aria-label={`Search ${et.title}`} />
        <button className="btn btn-ghost btn-sm">Search</button>
        {q && <Link className="small" href={`/admin/content/${et.key}`}>Clear</Link>}
      </form>

      {!data ? <p className="muted">Loading…</p> : data.items.length === 0 ? (
        <div className="card empty">
          <h3>{q ? "Nothing matches that search" : `No ${et.title.toLowerCase()} yet`}</h3>
          {et.canCreate && !q && <Link className="btn btn-primary" href={`/admin/content/${et.key}/new`}>Create the first {et.singular}</Link>}
        </div>
      ) : (
        <>
          <div className="card table-wrap">
            <table className="admin-table">
              <thead><tr>{cols.map((c) => <th key={c.name}>{c.label}</th>)}<th /></tr></thead>
              <tbody>
                {data.items.map((row) => (
                  <tr key={row.id}>
                    {cols.map((c, i) => {
                      const v = row.cells[c.name];
                      return (
                        <td key={c.name}>
                          {i === 0 ? <Link className="strong" href={`/admin/content/${et.key}/${row.id}`}>{v}</Link>
                            : c.kind === "Color" && v?.startsWith("#") ? <><span className="swatch" style={{ background: v }} />{v}</>
                            : v}
                        </td>
                      );
                    })}
                    <td className="right"><Link className="btn btn-ghost btn-sm" href={`/admin/content/${et.key}/${row.id}`}>Edit</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.pages > 1 && (
            <nav className="pager">
              {data.page > 1 && <button className="btn btn-ghost btn-sm" onClick={() => go({ page: data.page - 1 })}>← Prev</button>}
              <span className="muted small">Page {data.page} of {data.pages}</span>
              {data.page < data.pages && <button className="btn btn-ghost btn-sm" onClick={() => go({ page: data.page + 1 })}>Next →</button>}
            </nav>
          )}
        </>
      )}
    </>
  );
}
