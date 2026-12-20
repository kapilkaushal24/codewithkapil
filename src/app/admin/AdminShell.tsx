"use client";

import { LogoMark } from "@/components/LogoMark";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { adminFetch, type EntitySchema, type Me } from "@/lib/adminApi";
import { ThemeToggle } from "@/components/Header";

interface Ctx {
  me: Me; schema: EntitySchema[];
  flash: (message: string, kind?: "ok" | "error") => void;
  refreshMe: () => Promise<void>;
}
const AdminCtx = createContext<Ctx | null>(null);
export const useAdmin = () => useContext(AdminCtx)!;

export function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const bare = path === "/admin/login";
  const [me, setMe] = useState<Me | null>(null);
  const [schema, setSchema] = useState<EntitySchema[]>([]);
  const [message, setMessage] = useState<{ text: string; kind: "ok" | "error" } | null>(null);
  const [sideOpenOn, setSideOpenOn] = useState<string | null>(null);
  const sideOpen = sideOpenOn === path;

  const refreshMe = useCallback(async () => setMe(await adminFetch<Me>("/api/auth/me")), []);

  useEffect(() => {
    if (bare) return;
    Promise.all([adminFetch<Me>("/api/auth/me"), adminFetch<EntitySchema[]>("/api/admin/schema")])
      .then(([m, s]) => { setMe(m); setSchema(s); })
      .catch(() => { /* adminFetch redirects to sign-in on 401 */ });
  }, [bare]);

  useEffect(() => { if (!message) return; const t = setTimeout(() => setMessage(null), 5000); return () => clearTimeout(t); }, [message]);

  const ctx = useMemo<Ctx | null>(() => me && {
    me, schema, refreshMe,
    flash: (text, kind = "ok") => setMessage({ text, kind }),
  }, [me, schema, refreshMe]);

  if (bare) return <>{children}</>;
  if (!ctx) return <div className="login-wrap"><p className="muted">Loading the admin panel…</p></div>;

  const sections = [...new Set(schema.map((e) => e.section))];
  const isActive = (href: string) => (href === "/admin" ? path === "/admin" : path === href || path.startsWith(href + "/"));
  const hrefFor = (e: EntitySchema) => (e.key === "settings" ? "/admin/content/settings/1" : `/admin/content/${e.key}`);

  async function signOut() {
    await adminFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/admin/login");
  }

  return (
    <AdminCtx.Provider value={ctx}>
      <div className="admin-shell">
        <aside className={`admin-side${sideOpen ? " open" : ""}`}>
          <Link className="brand" href="/admin"><LogoMark animate={false} /><span className="brand-name">Admin</span></Link>
          <nav>
            <Link className={isActive("/admin") ? "active" : undefined} href="/admin">📊 Dashboard</Link>
            <Link className={isActive("/admin/visitors") ? "active" : undefined} href="/admin/visitors">📈 Visitors</Link>
            {sections.map((section) => (
              <div key={section} style={{ display: "contents" }}>
                <div className="side-label">{section}</div>
                {schema.filter((e) => e.section === section).map((e) => (
                  <Link key={e.key} className={isActive(`/admin/content/${e.key}`) ? "active" : undefined} href={hrefFor(e)}>{e.icon} {e.title}</Link>
                ))}
                {section === "Content" && <Link className={isActive("/admin/media") ? "active" : undefined} href="/admin/media">🖼️ Media library</Link>}
              </div>
            ))}
            <div className="side-label">You</div>
            <Link className={isActive("/admin/account") ? "active" : undefined} href="/admin/account">🔐 Account</Link>
            <a href="/" target="_blank" rel="noopener">↗ View site</a>
            <button type="button" className="linklike" onClick={signOut}>⎋ Sign out</button>
          </nav>
        </aside>
        <div className="admin-main">
          <div className="admin-top">
            <button className="icon-btn side-toggle" type="button" aria-label="Menu" onClick={() => setSideOpenOn(sideOpen ? null : path)}>☰</button>
            <span className="muted small">Signed in as {ctx.me.email}</span>
            <ThemeToggle />
          </div>
          {ctx.me.liveData && <div className="alert alert-warn">You are on your computer, but this is your live data. Anything you save, delete or send here happens on the real site.</div>}
          {message && <div className={`alert alert-${message.kind}`} role="status">{message.text}</div>}
          {children}
        </div>
      </div>
    </AdminCtx.Provider>
  );
}
