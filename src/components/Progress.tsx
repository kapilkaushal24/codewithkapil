"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { SubscribeForm } from "./SubscribeForm";
import type { QuickCheckItem } from "@/lib/types";

/**
 * Course progress, kept in this browser only (localStorage), shared by every component below.
 * "cwk-progress" lists finished lessons ("course/lesson"); "cwk-place" remembers the last place read in each course;
 * "cwk-quiz" lists lessons whose quick check was answered fully right.
 * Lessons open in order: a lesson opens once the one before it is finished.
 */
const DONE_KEY = "cwk-progress";
const QUIZ_KEY = "cwk-quiz";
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
const readQuiz = store<string[]>(QUIZ_KEY, NO_DONE, Array.isArray);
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
const useQuiz = () => useSyncExternalStore(subscribe, readQuiz, () => NO_DONE);
/** False while the page is rendered on the server and during hydration, so locks never hide content from search engines. */
const useMounted = () => useSyncExternalStore(subscribe, () => true, () => false);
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

/** A lesson is locked until the lesson before it (`after`) is finished. */
function useLocked(course: string, after?: { slug: string; title: string } | null) {
  const done = useDone();
  const mounted = useMounted();
  return mounted && !!after && !done.includes(`${course}/${after.slug}`);
}

const Lock = () => (
  <svg className="lock" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" /><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
  </svg>
);

export function LessonLink({ course, lesson, title, current, after }: { course: string; lesson: string; title: string; current?: boolean; after?: { slug: string; title: string } | null }) {
  const done = useDone().includes(`${course}/${lesson}`);
  const locked = useLocked(course, after) && !done;
  if (locked && !current) {
    return (
      <span className="lesson-locked" title={`Finish “${after!.title}” first`}>
        <Lock /><span>{title}<span className="sr-only"> (locked: finish “{after!.title}” first)</span></span>
      </span>
    );
  }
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
        <span className="muted small">{upcoming != null ? <>{upcoming ? `Next lesson: ${upcoming}. ` : "A new lesson is on its way. "}<a href="#new-lessons">Email me when it&apos;s out</a></> : "You finished every lesson."}</span>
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

/** Shows `code` in quick check text as code. */
function Inline({ text }: { text: string }) {
  return <>{text.split(/`([^`]+)`/).map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part))}</>;
}

/** Wraps a lesson's text: locked lessons show what to finish first instead. Admins always see everything. */
export function LessonGate({ course, after, isAdmin, children }: { course: string; after: { slug: string; title: string; number: number } | null; isAdmin: boolean; children: ReactNode }) {
  const locked = useLocked(course, after) && !isAdmin;
  return (
    <>
      {locked && (
        <section className="card lesson-gate" role="status">
          <span className="gate-icon"><Lock /></span>
          <h2>Finish lesson {after!.number} first</h2>
          <p className="muted">Lessons open one at a time. Finish “{after!.title}” and pass its quick check, and this lesson opens.</p>
          <Link className="btn btn-primary" href={`/courses/${course}/${after!.slug}`}>Go to lesson {after!.number} →</Link>
        </section>
      )}
      <div hidden={locked}>{children}</div>
    </>
  );
}

/** Questions at the end of a lesson. A wrong answer can be retried; getting every answer right lets the learner finish the lesson. */
export function QuickCheck({ items, course, lesson }: { items: QuickCheckItem[]; course: string; lesson: string }) {
  const [picked, setPicked] = useState<Record<number, number>>({});
  const key = `${course}/${lesson}`;
  const quiz = useQuiz(), done = useDone();
  const passedBefore = quiz.includes(key) || done.includes(key);
  const right = items.filter((q, i) => picked[i] === q.correct).length;
  const allRight = items.length > 0 && right === items.length;
  useEffect(() => {
    if (allRight && !readQuiz().includes(key)) write(QUIZ_KEY, [...readQuiz(), key]);
  }, [allRight, key]);
  if (!items.length) return null;
  return (
    <section className="quick-check" aria-labelledby="quick-check">
      <h2 id="quick-check">Quick check</h2>
      <p className="muted">
        {passedBefore ? "You already passed this check. Try it again any time." : `Get ${items.length === 1 ? "the question" : `all ${items.length} questions`} right to finish this lesson. You can retry wrong answers.`}
      </p>
      {items.map((q, i) => {
        const answer = picked[i];
        const ok = answer === q.correct;
        return (
          <fieldset key={q.question} className="card qc">
            <legend>{i + 1}. <Inline text={q.question} /></legend>
            <div className="quiz-options">
              {q.options.map((o, n) => {
                const state = answer !== n ? "" : ok ? " is-right" : " is-wrong";
                return (
                  <button key={o} type="button" className={`quiz-option${state}`} aria-pressed={answer === n} disabled={ok && n !== answer} onClick={() => setPicked((p) => ({ ...p, [i]: n }))}>
                    <span className="quiz-letter" aria-hidden="true">{answer === n ? (ok ? "✓" : "✕") : String.fromCharCode(65 + n)}</span><span><Inline text={o} /></span>
                  </button>
                );
              })}
            </div>
            <div role="status">
              {answer !== undefined && <p className="qc-note">{ok ? <><strong>Correct.</strong> <Inline text={q.explain} /></> : <><strong>Not quite.</strong> Try another answer.</>}</p>}
            </div>
          </fieldset>
        );
      })}
      {allRight && <p className="qc-all" role="status">All {items.length} correct. You can finish this lesson now ↓</p>}
    </section>
  );
}

/** End of a lesson: mark it done and see exactly what comes next. */
export function LessonFinish({ course, lesson, number, next, upcoming, newsletter, hasQuiz }: {
  course: string; lesson: string; number: number; next: { title: string; slug: string } | null; upcoming: string | null; newsletter: boolean; hasQuiz: boolean;
}) {
  const key = `${course}/${lesson}`;
  const done = useDone().includes(key);
  const quiz = useQuiz();
  const passed = !hasQuiz || quiz.includes(key);
  if (!done && !passed) {
    return (
      <section className="card lesson-finish is-waiting" aria-label="Finish this lesson">
        <div className="finish-row">
          <div>
            <strong className="finish-title">Pass the quick check to finish</strong>
            <span className="muted small">Answer every question above correctly. Then you can mark this lesson complete{next ? " and open the next one" : ""}.</span>
          </div>
          <div className="finish-actions"><a className="btn btn-primary" href="#quick-check">Go to the quick check ↑</a></div>
        </div>
      </section>
    );
  }
  return (
    <section className={`card lesson-finish${done ? " is-done" : ""}`} aria-label="Finish this lesson">
      <div className="finish-row">
        <div role="status">
          <strong className="finish-title">{done && <span className="tick is-on" aria-hidden="true" />}{done ? `Lesson ${number} complete` : "Finished this lesson?"}</strong>
          <span className="muted small">
            {next ? `Next: ${next.title}` : upcoming ? `Coming next: ${upcoming}` : upcoming != null ? "A new lesson is on its way." : done ? "That was the last lesson." : "Mark it complete to track your progress."}
          </span>
        </div>
        <div className="finish-actions">
          {done && <button type="button" className="link-btn" onClick={() => setDone(key, false)}>Mark as not done</button>}
          {next ? (
            <Link className="btn btn-primary" href={`/courses/${course}/${next.slug}`} onClick={() => setDone(key, true)}>{done ? "Next lesson →" : "Complete and continue →"}</Link>
          ) : !done && <button type="button" className="btn btn-primary" onClick={() => setDone(key, true)}>Mark lesson complete</button>}
        </div>
      </div>
      {!next && upcoming != null && newsletter && (
        <div className="finish-sub">
          <span>Get an email when the next lesson is out</span>
          <SubscribeForm source={`lesson-${lesson}`} button="Email me" />
        </div>
      )}
    </section>
  );
}
