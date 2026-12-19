"use client";

import { useEffect } from "react";

/*
 * The home page's motion layer. Everything here is decoration on top of a page that already works without it:
 *  - hero letters swell (weight up, width down on Bricolage's variable axes) as the cursor passes
 *  - a spotlight lights the blueprint grid under the cursor
 *  - a trailing cursor ring that names what you're pointing at ("Read", "Hi")
 *  - magnetic buttons
 *  - stats count up, timed with motionmaxxing's measured "snapSettle" curve
 *  - the topic marquee leans with your scroll speed
 * Touch screens get only the count-up; reduced motion gets nothing.
 */
const snapSettle = (t: number) => 1 - Math.pow(1 - t, 4.2); // ~54% of travel in the first 10% of time, long soft tail

export function HomeFx() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const fine = matchMedia("(pointer: fine)").matches;
    const off: (() => void)[] = [];
    const on = <K extends keyof WindowEventMap>(t: Window | Element, ev: K | string, fn: (e: never) => void, opts?: AddEventListenerOptions) => {
      t.addEventListener(ev, fn as EventListener, opts); off.push(() => t.removeEventListener(ev, fn as EventListener));
    };

    // ── count-up ──
    const io = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        io.unobserve(en.target);
        const el = en.target as HTMLElement, raw = el.dataset.final ?? el.textContent ?? "";
        el.dataset.final = raw;
        const m = raw.match(/^([^\d]*)([\d,.]+)(.*)$/); if (!m) continue;
        const target = Number(m[2].replace(/,/g, "")); if (!isFinite(target) || target === 0) continue;
        const t0 = performance.now(), dur = 1300;
        const step = (now: number) => {
          const p = Math.min(1, (now - t0) / dur);
          el.textContent = `${m[1]}${Math.round(target * snapSettle(p)).toLocaleString()}${m[3]}`;
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
    }, { threshold: .6 });
    document.querySelectorAll<HTMLElement>(".home [data-count]").forEach((el) => io.observe(el));
    off.push(() => io.disconnect());

    // ── marquee leans with scroll speed ──
    const marquee = document.querySelector<HTMLElement>(".mega-marquee");
    let lastY = scrollY, skew = 0, raf = 0;
    const lean = () => {
      const v = scrollY - lastY; lastY = scrollY;
      skew += (Math.max(-14, Math.min(14, v * .35)) - skew) * .12;
      marquee?.style.setProperty("--skew", `${skew.toFixed(2)}deg`);
      raf = requestAnimationFrame(lean);
    };
    if (marquee) { raf = requestAnimationFrame(lean); off.push(() => cancelAnimationFrame(raf)); }

    if (!fine) return () => off.forEach((f) => f());

    // ── hero: letter swell + grid spotlight ──
    const hero = document.querySelector<HTMLElement>(".hero2");
    const chars = [...document.querySelectorAll<HTMLElement>(".hero2 .mega .ch")];
    let px = -9999, py = -9999, heroRaf = 0;
    const paint = () => {
      heroRaf = 0;
      const R = Math.max(180, innerWidth * .16);
      for (const c of chars) {
        const r = c.getBoundingClientRect();
        const d = Math.hypot(px - (r.left + r.width / 2), py - (r.top + r.height / 2));
        const t0 = Math.max(0, 1 - d / R), t = t0 * t0 * (3 - 2 * t0);
        c.style.fontVariationSettings = `"wght" ${Math.round(600 + 200 * t)}, "wdth" ${(100 - 22 * t).toFixed(1)}, "opsz" 96`;
        c.style.transform = t ? `translateY(${(-t * .06).toFixed(3)}em)` : "";
        c.classList.toggle("hot", t > .55);
      }
    };
    if (hero) {
      on(hero, "pointermove", (e: PointerEvent) => {
        const r = hero.getBoundingClientRect();
        hero.style.setProperty("--mx", `${e.clientX - r.left}px`); hero.style.setProperty("--my", `${e.clientY - r.top}px`);
        px = e.clientX; py = e.clientY; if (!heroRaf) heroRaf = requestAnimationFrame(paint);
      });
      on(hero, "pointerleave", () => { px = py = -9999; if (!heroRaf) heroRaf = requestAnimationFrame(paint); hero.style.setProperty("--mx", "-999px"); });
    }

    // ── cursor ring ──
    const ring = document.createElement("div");
    ring.className = "fx-cursor"; ring.setAttribute("aria-hidden", "true"); ring.innerHTML = "<span></span>";
    document.body.appendChild(ring); off.push(() => ring.remove());
    const label = ring.firstElementChild as HTMLElement;
    let tx = -100, ty = -100, cx = -100, cy = -100, ringRaf = 0;
    const follow = () => {
      cx += (tx - cx) * .2; cy += (ty - cy) * .2;
      ring.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      ringRaf = requestAnimationFrame(follow);
    };
    ringRaf = requestAnimationFrame(follow); off.push(() => cancelAnimationFrame(ringRaf));
    on(window, "pointermove", (e: PointerEvent) => {
      tx = e.clientX; ty = e.clientY; ring.classList.add("on");
      const el = (e.target as Element | null)?.closest?.("[data-cursor], a, button, input, textarea, select");
      const text = el?.getAttribute("data-cursor") ?? "";
      ring.classList.toggle("is-link", !!el && !el.matches("input, textarea, select"));
      ring.classList.toggle("is-label", !!text);
      ring.classList.toggle("is-text", !!el && el.matches("input, textarea"));
      if (label.textContent !== text) label.textContent = text;
    }, { passive: true });
    on(document.documentElement, "pointerleave", () => ring.classList.remove("on"));

    // ── magnetic buttons ──
    document.querySelectorAll<HTMLElement>(".home .btn, .home .pill-link, .home .ticker").forEach((b) => {
      on(b, "pointermove", (e: PointerEvent) => {
        const r = b.getBoundingClientRect();
        b.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * .22).toFixed(1)}px, ${((e.clientY - r.top - r.height / 2) * .3).toFixed(1)}px)`;
      });
      on(b, "pointerleave", () => { b.style.transform = ""; });
    });

    return () => off.forEach((f) => f());
  }, []);
  return null;
}
