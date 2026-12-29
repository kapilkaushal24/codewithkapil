import Link from "next/link";
import { Suspense } from "react";
import { getSite } from "@/lib/api";
import { Header } from "@/components/Header";
import { Brand } from "@/components/Brand";
import { Social } from "@/components/Bits";
import { SubscribeForm } from "@/components/SubscribeForm";
import { SearchModal } from "@/components/SearchModal";
import { Effects } from "@/components/Effects";
import { NavProgress } from "@/components/NavProgress";
import { CookieNotice } from "@/components/Client";
import { Analytics, CountVisit } from "@/components/Visits";
import { gaId } from "@/lib/ga";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { settings: s, navLinks } = await getSite();
  const ga = gaId(s);
  const [first, rest] = splitOnce(s.siteName);
  const ext = (newTab: boolean) => (newTab ? { target: "_blank", rel: "noopener" } : {});

  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      {s.announcementEnabled && s.announcementText && (
        <div className="announce">
          {s.announcementUrl ? <Link href={s.announcementUrl}>{s.announcementText} <span aria-hidden="true">→</span></Link> : <span>{s.announcementText}</span>}
        </div>
      )}
      <Header s={s} links={navLinks} />

      <main id="main">{children}</main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div>
            <Brand s={s} />
            <p className="muted">{s.tagline}</p>
            <Social s={s} />
          </div>
          <div>
            <p className="footer-h">Explore</p>
            <Link href="/blog">Blog</Link>
            <Link href="/categories">Categories</Link>
            {s.navCourses && <Link href="/courses">Courses</Link>}
            {s.navResources && <Link href="/resources">Tools &amp; resources</Link>}
            {s.navProjects && <Link href="/projects">Projects</Link>}
            {s.navInterview && <Link href="/interview">Interview prep</Link>}
            <a href="/rss.xml">RSS feed</a>
            <Link href="/privacy">Privacy</Link>
          </div>
          <div>
            <p className="footer-h">Connect</p>
            {s.topmateUrl && <a href={s.topmateUrl} target="_blank" rel="noopener">Book a 1:1 call ↗</a>}
            {s.navNewsletter && <Link href="/newsletter">Newsletter</Link>}
            {s.navNewsletter && <Link href="/free">Free downloads</Link>}
            {s.navGuides && <Link href="/guides">Guides</Link>}
            {s.navAbout && <Link href="/about">About</Link>}
            {s.navSponsor && <Link href="/sponsor">Sponsor</Link>}
            <Link href="/contact">Contact</Link>
            {navLinks.filter((l) => l.location === "Footer").map((l) => (
              <a key={l.id} href={l.url} {...ext(l.newTab)}>{l.label}</a>
            ))}
          </div>
          {s.navNewsletter && (
            <div className="footer-sub">
              <p className="footer-h">{s.newsletterName}</p>
              <p className="muted small">{s.newsletterSchedule}. Unsubscribe anytime.</p>
              <SubscribeForm source="footer" />
            </div>
          )}
        </div>
        <div className="container footer-bottom">
          <span>© {new Date().getUTCFullYear()} {s.authorName}. {s.footerText}</span>
          <span>{s.location}{s.location ? " · " : ""}<a href="#main">Back to top ↑</a></span>
        </div>
        <div className="wordmark" aria-hidden="true">{first}{rest && <> <em>{rest}</em></>}</div>
      </footer>

      <SearchModal />
      {ga ? <Analytics id={ga} /> : s.cookieBanner && <CookieNotice />}
      <CountVisit />
      <Effects />
      <Suspense><NavProgress /></Suspense>
      {s.headHtml && <div hidden dangerouslySetInnerHTML={{ __html: s.headHtml }} />}
    </>
  );
}

function splitOnce(name: string): [string, string] {
  const i = name.indexOf(" ");
  return i < 0 ? [name, ""] : [name.slice(0, i), name.slice(i + 1)];
}
