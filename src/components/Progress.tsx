"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { SubscribeForm } from "./SubscribeForm";
import type { QuickCheckItem } from "@/lib/types";

/**
 * Course progress, kept in this browser only (localStorage), shared by every component below.
 * "cwk-progress" lists finished lessons ("course/lesson"); "cwk-place" remembers the last place read in each course.
 */
const DONE_KEY = "cwk-progress";
const PLACE_KEY = "cwk-place";
const EVENT = "cwk:progress";

interface Place { lesson: string; title: string; courseTitle: string; section: string | null; sectionTitle: string | null; at: number }
type Places = Record<string, Place>;
export interface LessonInfo { slug: string; title: string; minutes: number }

function store<T>(key: string, empty: T, valid: (v: unknown) => boolean) {
  let cache: { raw: string | null; value: T } = { raw: null, value: empty };
  return () => {
    let raw: string | null = null;
    try { raw = localStorage.getItem(key); } catch { /* storage blocked */ }
    if (raw !== cache.raw) {
      let value = empty;
      try { const v = JSON.parse(raw ?? "null"); if (valid(v)) value = v as T; } catch { /* ignore */ }
      cache = { raw, value };
    }
    return cache.value;
  };
}
const NO_DONE: string[] = [];
const NO_PLACES: Places = {};
const readDone = store<string[]>(DONE_KEY, NO_DONE, Array.isArray);
const readPlaces = store<Places>(PLACE_KEY, NO_PLACES, (v) => !!v && typeof v === "object" && !Array.isArray(v));

function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage blocked or full */ }
  dispatchEvent(new Event(EVENT));
}
function subscribe(cb: () => void) {
  addEventListener(EVENT, cb); addEventListener("storage", cb);
  return () => { removeEventListener(EVENT, cb); removeEventListener("storage", cb); };
}
const useDone = () => useSyncExternalStore(subscribe, readDone, () => NO_DONE);
const usePlaces = () => useSyncExternalStore(subscribe, readPlaces, () => NO_PLACES);

function setDone(key: string, done: boolean) {
  const set = new Set(readDone());
  if (done) set.add(key); else set.delete(key);
  write(DONE_KEY, [...set]);
}

export function CourseProgress({ course, lessons, alwaysShow }: { course: string; lessons: string[]; alwaysShow?: boolean }) {
  const all = useDone();
  const done = lessons.filter((l) => all.includes(`${course}/${l}`)).length;
  if (!lessons.length || (!done && !alwaysShow)) return null;
  return (
    <div className="course-progress">
      <div className="bar" aria-hidden="true"><span style={{ width: `${Math.round((done / lessons.length) * 100)}%` }} /></div>
      <span className="muted small">{done} of {lessons.length} available {lessons.length === 1 ? "lesson" : "lessons"} done</span>
    </div>
  );
}

export function LessonLink({ course, lesson, title, current }: { course: string; lesson: string; title: string; current?: boolean }) {
  const done = useDone().includes(`${course}/${lesson}`);
  return (
    <Link href={`/courses/${course}/${lesson}`} className={done ? "done" : undefined} aria-current={current ? "page" : undefined}>
      <span className="tick" aria-hidden="true" /><span>{title}{done && <span className="sr-only"> (completed)</span>}</span>
    </Link>
  );
}

/** The course page's main button. It always names the lesson it opens. */
export function ContinueButton({ course, lessons, upcoming }: { course: string; lessons: LessonInfo[]; upcoming?: string | null }) {
  const done = useDone();
  const place = usePlaces()[course];
  if (!lessons.length) return null;
  const isDone = (l: LessonInfo) => done.includes(`${course}/${l.slug}`);
  const reading = lessons.find((l) => l.slug === place?.lesson && !isDone(l));
  const next = reading ?? lessons.find((l) => !isDone(l));

  if (!next) {
    return (
      <div className="up-to-date" role="status">
        <strong><span className="tick is-on" aria-hidden="true" />You&apos;re up to date</strong>
        <span className="muted small">{upcoming ? <>Next lesson: {upcoming}. <a href="#new-lessons">Email me when it&apos;s out</a></> : "You finished every lesson."}</span>
      </div>
    );
  }
  const started = !!reading || lessons.some(isDone);
  const hash = reading && place?.section ? `#${place.section}` : "";
  return (
    <div className="continue">
      <Link className="btn btn-primary btn-lg" href={`/courses/${course}/${next.slug}${hash}`}>{started ? "Continue learning" : `Start lesson ${lessons.indexOf(next) + 1}`} →</Link>
      <span className="muted small">{next.title}{hash && place?.sectionTitle ? ` · ${place.sectionTitle}` : next.minutes > 0 ? ` · ${next.minutes} min` : ""}</span>
    </div>
  );
}

/** Courses page: one card that takes a returning learner straight back to where they stopped. */
export function ResumeCard({ courses }: { courses: string[] }) {
  const done = useDone();
  const places = usePlaces();
  const last = Object.entries(places)
    .filter(([course, p]) => courses.includes(course) && !done.includes(`${course}/${p.lesson}`))
    .sort((a, b) => b[1].at - a[1].at)[0];
  if (!last) return null;
  const [course, p] = last;
  return (
    <section className="container resume-wrap">
      <Link className="card resume-card" href={`/courses/${course}/${p.lesson}${p.section ? `#${p.section}` : ""}`}>
        <span>
          <span className="eyebrow">Pick up where you left off</span>
          <strong>{p.title}</strong>
          <span className="muted small">{p.courseTitle}{p.sectionTitle ? ` · ${p.sectionTitle}` : ""}</span>
        </span>
        <span className="btn btn-primary" aria-hidden="true">Continue →</span>
      </Link>
    </section>
  );
}

/**
 * Remembers the section being read. Coming back to a half-read lesson offers a jump to that
 * section instead of moving the page by itself.
 */
export function PlaceKeeper({ course, courseTitle, lesson, title }: { course: string; courseTitle: string; lesson: string; title: string }) {
  const [resume, setResume] = useState<{ id: string; title: string } | null>(null);

  useEffect(() => {
    const heads = [...document.querySelectorAll<HTMLElement>("#article-body h2[id]")];
    const before = readPlaces()[course];
    const target = before?.lesson === lesson && before.section ? heads.find((h) => h.id === before.section) : undefined;
    const offer = target && !location.hash && scrollY < 200 && !readDone().includes(`${course}/${lesson}`);
    const raf = requestAnimationFrame(() => setResume(offer ? { id: target.id, title: target.textContent ?? "" } : null));

    let saved: string | null | undefined = offer ? target.id : undefined;
    const save = () => {
      let current: HTMLElement | null = null;
      for (const h of heads) if (h.getBoundingClientRect().top < 160) current = h;
      // Keep the older, further place until the reader actually starts scrolling through the lesson
      if (!current && saved) return;
      const id = current?.id ?? null;
      if (id === saved) return;
      saved = id;
      write(PLACE_KEY, { ...readPlaces(), [course]: { lesson, title, courseTitle, section: id, sectionTitle: current?.textContent ?? null, at: Date.now() } satisfies Place });
    };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => { clearTimeout(timer); timer = setTimeout(save, 250); };
    save();
    addEventListener("scroll", onScroll, { passive: true });
    return () => { cancelAnimationFrame(raf); clearTimeout(timer); removeEventListener("scroll", onScroll); };
  }, [course, courseTitle, lesson, title]);

  if (!resume) return null;
  return (
    <p className="resume-note">
      <a href={`#${resume.id}`} onClick={() => setResume(null)}>Continue from “{resume.title}” ↓</a>
      <button type="button" className="link-btn" onClick={() => setResume(null)}>Start from the top</button>
    </p>
  );
}

/** Questions at the end of a lesson. Nothing is scored or stored: a wrong answer explains itself and can be retried. */
export function QuickCheck({ items }: { items: QuickCheckItem[] }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  if (!items.length) return null;
  const right = items.filter((q, i) => picked[i] === q.correct).length;
  return (
    <section className="quick-check" aria-labelledby="quick-check">
      <h2 id="quick-check">Quick check</h2>
      <p className="muted">{items.length} {items.length === 1 ? "question" : "questions"} to see what stuck. No score is saved.</p>
      {items.map((q, i) => {
        const answer = picked[i];
        const ok = answer === q.correct;
        return (
          <fieldset key={q.question} className="card qc">
            <legend>{i + 1}. {q.question}</legend>
            <div className="quiz-options">
              {q.options.map((o, n) => {
                const state = answer !== n ? "" : ok ? " is-right" : " is-wrong";
                return (
                  <button key={o} type="button" className={`quiz-option${state}`} aria-pressed={answer === n} disabled={ok && n !== answer} onClick={() => setPicked((p) => ({ ...p, [i]: n }))}>
                    <span className="quiz-letter" aria-hidden="true">{answer === n ? (ok ? "✓" : "✕") : String.fromCharCode(65 + n)}</span>{o}
                  </button>
                );
              })}
            </div>
            <div role="status">
              {answer !== undefined && <p className="qc-note">{ok ? <><strong>Correct.</strong> {q.explain}</> : <><strong>Not quite.</strong> Try another answer.</>}</p>}
            </div>
          </fieldset>
        );
      })}
      {right === items.length && <p className="qc-all" role="status">All {items.length} correct. You&apos;re ready to move on.</p>}
    </section>
  );
}

/** End of a lesson: mark it done and see exactly what comes next. */
export function LessonFinish({ course, lesson, number, next, upcoming, newsletter }: {
  course: string; lesson: string; number: number; next: { title: string; slug: string } | null; upcoming: string | null; newsletter: boolean;
}) {
  const key = `${course}/${lesson}`;
  const done = useDone().includes(key);
  return (
    <section className={`card lesson-finish${done ? " is-done" : ""}`} aria-label="Finish this lesson">
      <div className="finish-row">
        <div role="status">
          <strong className="finish-title">{done && <span className="tick is-on" aria-hidden="true" />}{done ? `Lesson ${number} complete` : "Finished this lesson?"}</strong>
          <span className="muted small">
            {next ? `Next: ${next.title}` : upcoming ? `Coming next: ${upcoming}` : done ? "That was the last lesson." : "Mark it complete to track your progress."}
          </span>
        </div>
        <div className="finish-actions">
          {done && <button type="button" className="link-btn" onClick={() => setDone(key, false)}>Mark as not done</button>}
          {next ? (
            <Link className="btn btn-primary" href={`/courses/${course}/${next.slug}`} onClick={() => setDone(key, true)}>{done ? "Next lesson →" : "Complete and continue →"}</Link>
          ) : !done && <button type="button" className="btn btn-primary" onClick={() => setDone(key, true)}>Mark lesson complete</button>}
        </div>
      </div>
      {!next && upcoming && newsletter && (
        <div className="finish-sub">
          <span>Get an email when the next lesson is out</span>
          <SubscribeForm source={`lesson-${lesson}`} button="Email me" />
        </div>
      )}
    </section>
  );
}
