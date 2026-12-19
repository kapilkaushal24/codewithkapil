"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { adminFetch } from "@/lib/adminApi";
import { formatDate } from "@/lib/format";

interface Dashboard {
  posts: number; drafts: number; courses: number; lessons: number; subscribers: number; pending: number; newMessages: number; views: number;
  messages: { id: number; subject: string; intent: string; name: string; isRead: boolean }[];
  recentSubscribers: { id: number; email: string; confirmed: boolean; createdAt: string }[];
  topPosts: { id: number; title: string; views: number }[];
  growth: { day: string; count: number }[];
  smtpMissing: boolean; mustChangePassword: boolean;
}

export default function DashboardPage() {
  const [d, setD] = useState<Dashboard | null>(null);
  useEffect(() => { document.title = "Dashboard · Admin"; adminFetch<Dashboard>("/api/admin/dashboard").then(setD).catch(() => {}); }, []);
  if (!d) return <p className="muted">Loading…</p>;
  const max = Math.max(1, ...d.growth.map((g) => g.count));

  return (
    <>
      <div className="admin-head">
        <h1>Dashboard</h1>
        <div className="row-gap">
          <Link className="btn btn-primary btn-sm" href="/admin/content/posts/new">+ New post</Link>
          <Link className="btn btn-ghost btn-sm" href="/admin/content/issues/new">+ New newsletter issue</Link>
          <Link className="btn btn-ghost btn-sm" href="/admin/content/lessons/new">+ New lesson</Link>
        </div>
      </div>
      {d.mustChangePassword && <div className="alert alert-warn">The admin account still uses its starting password. <Link href="/admin/account">Change it now →</Link></div>}
      {d.smtpMissing && <div className="alert alert-info">Email isn&apos;t set up yet, so confirmation emails and newsletters are written to the server (function) log instead of being sent. <Link href="/admin/content/settings/1#g-email-smtp">Add SMTP settings →</Link></div>}

      <div className="kpis">
        <Link className="card kpi" href="/admin/content/posts"><span>Published posts</span><strong>{d.posts}</strong><em>{d.drafts} drafts</em></Link>
        <Link className="card kpi" href="/admin/content/subscribers"><span>Subscribers</span><strong>{d.subscribers}</strong><em>{d.pending} awaiting confirmation</em></Link>
        <Link className="card kpi" href="/admin/content/courses"><span>Active courses</span><strong>{d.courses}</strong><em>{d.lessons} lessons live</em></Link>
        <Link className="card kpi" href="/admin/content/messages"><span>New messages</span><strong>{d.newMessages}</strong><em>{d.views} total article views</em></Link>
      </div>

      <div className="admin-grid">
        <div className="card panel">
          <h2>New subscribers · last 30 days</h2>
          <div className="spark" role="img" aria-label="Subscribers per day for the last 30 days">
            {d.growth.map((g) => <span key={g.day} title={`${formatDate(g.day)}: ${g.count}`} style={{ height: `${Math.max(3, (g.count * 100) / max)}%` }} />)}
          </div>
          <ul className="plain">
            {d.recentSubscribers.map((s) => <li key={s.id}><span>{s.email}</span><span className="muted small">{s.confirmed ? "confirmed" : "pending"} · {formatDate(s.createdAt)}</span></li>)}
            {d.recentSubscribers.length === 0 && <li className="muted">No subscribers yet.</li>}
          </ul>
          <a className="small" href="/api/admin/subscribers.csv">Export all as CSV ↓</a>
        </div>
        <div className="card panel">
          <h2>Latest messages</h2>
          <ul className="plain">
            {d.messages.map((m) => <li key={m.id}><Link href={`/admin/content/messages/${m.id}`}>{m.isRead ? "" : "● "}{m.subject}</Link><span className="muted small">{m.intent} · {m.name}</span></li>)}
            {d.messages.length === 0 && <li className="muted">No messages yet.</li>}
          </ul>
          <h2 style={{ marginTop: "1.5rem" }}>Most-read posts</h2>
          <ul className="plain">
            {d.topPosts.map((p) => <li key={p.id}><Link href={`/admin/content/posts/${p.id}`}>{p.title}</Link><span className="muted small">{p.views} views</span></li>)}
          </ul>
        </div>
      </div>
    </>
  );
}
