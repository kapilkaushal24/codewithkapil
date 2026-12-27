"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import hljs from "highlight.js/lib/core";
import csharp from "highlight.js/lib/languages/csharp";
import bash from "highlight.js/lib/languages/bash";
import json from "highlight.js/lib/languages/json";
import yaml from "highlight.js/lib/languages/yaml";
import xml from "highlight.js/lib/languages/xml";
import sql from "highlight.js/lib/languages/sql";
import typescript from "highlight.js/lib/languages/typescript";
import javascript from "highlight.js/lib/languages/javascript";
import dockerfile from "highlight.js/lib/languages/dockerfile";
import powershell from "highlight.js/lib/languages/powershell";
import python from "highlight.js/lib/languages/python";
import http from "highlight.js/lib/languages/http";

for (const [name, lang] of Object.entries({ csharp, bash, json, yaml, xml, sql, typescript, javascript, dockerfile, powershell, python, http }))
  hljs.registerLanguage(name, lang);
hljs.registerAliases(["cs", "c#"], { languageName: "csharp" });
hljs.registerAliases(["sh", "shell"], { languageName: "bash" });
hljs.registerAliases(["html"], { languageName: "xml" });
hljs.configure({ ignoreUnescapedHTML: true });

/**
 * Page behaviour that works on the rendered HTML: code highlighting and copy buttons,
 * reveal-on-scroll, count-up numbers, the cursor spotlight on cards and the reading progress bar.
 * Runs again after every client-side navigation.
 */
export function Effects() {
  const path = usePathname();

  useEffect(() => {
    const $$ = <T extends Element>(s: string, el: ParentNode = document) => [...el.querySelectorAll<T>(s)];
    const cleanups: (() => void)[] = [];

    // Code highlighting + copy buttons
    $$<HTMLElement>("pre code:not(.hljs)").forEach((el) => hljs.highlightElement(el));
    $$<HTMLPreElement>(".prose pre").forEach((pre) => {
      if (pre.parentElement?.classList.contains("code-block")) return;
      // The button sits outside <pre>, so it stays put when long code is scrolled sideways
      const box = document.createElement("div");
      box.className = "code-block"; pre.replaceWith(box); box.appendChild(pre);
      const btn = document.createElement("button");
      btn.className = "copy-btn"; btn.type = "button"; btn.textContent = "Copy";
      btn.addEventListener("click", async () => {
        await navigator.clipboard.writeText(pre.querySelector("code")?.innerText ?? pre.innerText);
        btn.textContent = "Copied!"; setTimeout(() => (btn.textContent = "Copy"), 1500);
      });
      box.appendChild(btn);
    });

    // Reading progress + table-of-contents highlight
    const bar = document.getElementById("read-progress");
    const body = document.getElementById("article-body");
    if (bar && body) {
      const tocLinks = $$<HTMLAnchorElement>(".toc a");
      const heads = tocLinks.map((a) => document.getElementById(decodeURIComponent(a.hash.slice(1)))).filter(Boolean) as HTMLElement[];
      const onScroll = () => {
        const r = body.getBoundingClientRect();
        const pct = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)));
        bar.style.width = pct * 100 + "%";
        let current = heads[0];
        for (const h of heads) if (h.getBoundingClientRect().top < 120) current = h;
        tocLinks.forEach((a) => a.classList.toggle("active", !!current && a.hash === "#" + current.id));
      };
      addEventListener("scroll", onScroll, { passive: true }); onScroll();
      cleanups.push(() => removeEventListener("scroll", onScroll));
    }

    // Reveal on scroll + count-up stats
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce && "IntersectionObserver" in window) {
      const targets = $$<HTMLElement>("main .section-head, main .grid > *, main .bento > *, main .spotlight, main .about-strip, main .cta-band, main .stats, main .popular > *, main .faq, main .curriculum, main .issue-list")
        .filter((el) => !el.classList.contains("in"));
      targets.forEach((el, i) => { el.classList.add("reveal"); el.style.transitionDelay = (i % 3) * 70 + "ms"; });
      const io = new IntersectionObserver((entries) => entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add("in"); io.unobserve(en.target);
        $$<HTMLElement>("[data-count]", en.target).forEach(countUp);
      }), { rootMargin: "0px 0px -8% 0px" });
      targets.forEach((el) => io.observe(el));
      cleanups.push(() => io.disconnect());
    }

    return () => cleanups.forEach((c) => c());
  }, [path]);

  // Cursor spotlight on cards (one listener for the whole app)
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const card = (e.target as Element | null)?.closest?.<HTMLElement>(".card");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", e.clientX - r.left + "px");
      card.style.setProperty("--my", e.clientY - r.top + "px");
    };
    addEventListener("pointermove", onMove, { passive: true });
    return () => removeEventListener("pointermove", onMove);
  }, []);

  return null;
}

function countUp(el: HTMLElement) {
  if (el.dataset.counted) return;
  el.dataset.counted = "1";
  const m = el.textContent?.trim().match(/^([\d,]+)(.*)$/);
  if (!m) return;
  const end = parseInt(m[1].replace(/,/g, ""), 10), suffix = m[2], t0 = performance.now(), dur = 1100;
  const step = (now: number) => {
    const p = Math.min(1, (now - t0) / dur), v = Math.round(end * (1 - Math.pow(1 - p, 3)));
    el.textContent = v.toLocaleString("en-US") + suffix;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
