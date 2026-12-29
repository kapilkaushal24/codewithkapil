"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

const EVENT = "cwk:navigate";
const pageOf = (u: URL | Location) => u.pathname + u.search;

/** Shows the line for a navigation that doesn't start with a link, e.g. a search result. */
export function startNavProgress(href: string) {
  dispatchEvent(new CustomEvent(EVENT, { detail: href }));
}

/** Answers a click on a link at once: a line at the top of the window until the next page is ready. */
export function NavProgress() {
  const path = usePathname();
  const search = useSearchParams().toString();
  const here = path + (search ? `?${search}` : "");
  // The line remembers the page it started on, so it goes away by itself after navigation.
  const [from, setFrom] = useState<string | null>(null);

  useEffect(() => {
    const start = (href: string) => {
      const to = new URL(href, location.href);
      // files, feeds and other sites don't replace this page
      if (to.origin !== location.origin || pageOf(to) === pageOf(location) || /^\/(api|uploads)\/|\.\w+$/.test(to.pathname)) return;
      setFrom(here);
    };
    const onClick = (e: MouseEvent) => {
      if (e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>("a[href]");
      if (a && !a.hasAttribute("download") && (!a.target || a.target === "_self")) start(a.href);
    };
    const onEvent = (e: Event) => start((e as CustomEvent<string>).detail);
    document.addEventListener("click", onClick, true);
    addEventListener(EVENT, onEvent);
    return () => { document.removeEventListener("click", onClick, true); removeEventListener(EVENT, onEvent); };
  }, [here]);

  // never left on screen when a navigation fails or is cancelled
  useEffect(() => {
    if (from === null) return;
    const t = setTimeout(() => setFrom(null), 10_000);
    return () => clearTimeout(t);
  }, [from]);

  return from === here ? <div className="nav-progress" aria-hidden="true" /> : null;
}
