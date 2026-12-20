"use client";

import Link from "next/link";
import { useRef } from "react";
import { img as resized } from "@/lib/img";

export interface IndexRow {
  href: string;
  title: string;
  /** Small label above the title, e.g. a category or tech tag. */
  kicker?: string | null;
  /** One line under the title: summary or excerpt. */
  text?: string | null;
  /** Short facts on the right, e.g. "12 lessons", "8 min read". */
  meta?: string[];
  /** Shown as a floating preview that follows the cursor (desktop only). */
  image?: string | null;
  badge?: string | null;
}

/**
 * An editorial, numbered list: big titles on hairlines, the row lights up on hover
 * and its cover image floats beside the cursor. Without a mouse it is a plain list.
 */
export function IndexList({ rows, start = 1 }: { rows: IndexRow[]; start?: number }) {
  const preview = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);

  const move = (e: React.PointerEvent) => {
    const el = preview.current;
    if (!el || e.pointerType !== "mouse") return;
    const box = el.parentElement!.getBoundingClientRect();
    el.style.transform = `translate(${e.clientX - box.left + 28}px, ${e.clientY - box.top - 110}px)`;
  };
  const show = (src?: string | null) => {
    const el = preview.current;
    if (!el || !img.current) return;
    if (src) { img.current.src = resized(src, 700); el.classList.add("on"); } else el.classList.remove("on");
  };

  return (
    <div className="index-list" onPointerMove={move} onPointerLeave={() => show(null)}>
      <div className="index-preview" ref={preview} aria-hidden="true"><img ref={img} alt="" /></div>
      <ol>
        {rows.map((r, i) => (
          <li key={r.href}>
            <Link className="index-row" data-cursor="Open" href={r.href} onPointerEnter={() => show(r.image)}>
              <span className="index-num">{String(start + i).padStart(2, "0")}</span>
              <span className="index-main">
                {r.kicker && <span className="index-kicker">{r.kicker}{r.badge && <em>{r.badge}</em>}</span>}
                <span className="index-title">{r.title}</span>
                {r.text && <span className="index-text">{r.text}</span>}
              </span>
              {r.meta && r.meta.length > 0 && <span className="index-meta">{r.meta.map((m) => <span key={m}>{m}</span>)}</span>}
              <span className="index-arrow" aria-hidden="true">→</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
