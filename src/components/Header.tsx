"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { NavLink, Settings } from "@/lib/types";
import { Brand } from "./Brand";

export function Header({ s, links }: { s: Settings; links: NavLink[] }) {
  const path = usePathname();
  // The menu remembers the page it was opened on, so it closes itself after navigation.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === path;
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const active = (p: string) => (path.startsWith(p) ? "active" : undefined);
  const items: [boolean, string, string][] = [
    [true, "/blog", "Blog"],
    [s.navCourses, "/courses", "Courses"],
    [s.navNewsletter, "/newsletter", "Newsletter"],
    [s.navResources, "/resources", "Tools"],
    [s.navGuides, "/guides", "Guides"],
    [s.navProjects, "/projects", "Projects"],
    [s.navInterview, "/interview", "Interview"],
    [s.navSponsor, "/sponsor", "Sponsor"],
    [s.navAbout, "/about", "About"],
  ];

  return (
    <header className={`site-header${scrolled ? " scrolled" : ""}`}>
      <div className="container header-row">
        <Brand s={s} label />
        <nav className={`main-nav${open ? " open" : ""}`} id="main-nav" aria-label="Main">
          {items.filter(([show]) => show).map(([, href, label]) => (
            <Link key={href} className={active(href)} href={href}>{label}</Link>
          ))}
          {links.filter((l) => l.location === "Header").map((l) => (
            <a key={l.id} href={l.url} target={l.newTab ? "_blank" : undefined} rel={l.newTab ? "noopener" : undefined}>{l.label}</a>
          ))}
        </nav>
        <div className="header-actions">
          <button className="icon-btn search-trigger" type="button" aria-label="Search" onClick={() => window.dispatchEvent(new Event("cwk:search"))}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <kbd>Ctrl K</kbd>
          </button>
          <ThemeToggle />
          {s.navNewsletter && <Link className="btn btn-primary btn-sm hide-sm" href="/newsletter#subscribe">{s.navCtaText}</Link>}
          <button className="icon-btn menu-btn" type="button" aria-controls="main-nav" aria-expanded={open} aria-label="Menu" onClick={() => setOpenOn(open ? null : path)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
        </div>
      </div>
    </header>
  );
}

export function ThemeToggle({ className = "icon-btn" }: { className?: string }) {
  const toggle = () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
  };
  return (
    <button className={className} type="button" onClick={toggle} aria-label="Switch between light and dark mode">
      <svg className="i-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
      <svg className="i-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
    </button>
  );
}
