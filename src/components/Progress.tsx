"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";

/** Course progress, kept in this browser only (localStorage), shared by every component below. */
const KEY = "cwk-progress";
const EVENT = "cwk:progress";
const EMPTY: string[] = [];
let cache: { raw: string | null; list: string[] } = { raw: null, list: EMPTY };

function read(): string[] {
  const raw = localStorage.getItem(KEY);
  if (raw !== cache.raw) {
    let list: string[] = EMPTY;
    try { list = JSON.parse(raw ?? "[]"); } catch { /* ignore */ }
    cache = { raw, list: Array.isArray(list) ? list : EMPTY };
  }
  return cache.list;
}
function subscribe(cb: () => void) {
  addEventListener(EVENT, cb); addEventListener("storage", cb);
  return () => { removeEventListener(EVENT, cb); removeEventListener("storage", cb); };
}
const useDone = () => useSyncExternalStore(subscribe, read, () => EMPTY);

function toggle(key: string) {
  const set = new Set(read());
  if (set.has(key)) set.delete(key); else set.add(key);
  localStorage.setItem(KEY, JSON.stringify([...set]));
  dispatchEvent(new Event(EVENT));
}

export function CourseProgress({ course, total, alwaysShow }: { course: string; total: number; alwaysShow?: boolean }) {
  const done = useDone().filter((k) => k.startsWith(course + "/")).length;
  if (!total || (!done && !alwaysShow)) return null;
  return (
    <div className="course-progress">
      <div className="bar"><span style={{ width: `${Math.round((done / total) * 100)}%` }} /></div>
      <span className="muted small">{done} of {total} lessons complete</span>
    </div>
  );
}

export function LessonLink({ course, lesson, title }: { course: string; lesson: string; title: string }) {
  const done = useDone().includes(`${course}/${lesson}`);
  return (
    <Link href={`/courses/${course}/${lesson}`} className={done ? "done" : undefined}>
      <span className="tick" aria-hidden="true" />{title}
    </Link>
  );
}

export function CompleteButton({ course, lesson }: { course: string; lesson: string }) {
  const key = `${course}/${lesson}`;
  const done = useDone().includes(key);
  return (
    <button className={`btn ${done ? "btn-ghost" : "btn-primary"}`} type="button" onClick={() => toggle(key)} aria-pressed={done}>
      {done ? "✓ Completed" : "Mark as complete"}
    </button>
  );
}

/** "Start learning" turns into "Continue" once the reader has finished a lesson. */
export function ContinueButton({ course, lessons }: { course: string; lessons: string[] }) {
  const done = useDone();
  if (!lessons.length) return null;
  const started = lessons.some((l) => done.includes(`${course}/${l}`));
  const next = lessons.find((l) => !done.includes(`${course}/${l}`)) ?? lessons[0];
  return <Link className="btn btn-primary btn-lg" href={`/courses/${course}/${next}`}>{started ? "Continue learning →" : "Start learning"}</Link>;
}
