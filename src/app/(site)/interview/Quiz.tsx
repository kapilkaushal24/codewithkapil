"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Freebie, InterviewQuestion } from "@/lib/types";
import { FreebieCta } from "@/components/Bits";

/** One question at a time: pick an answer, see if it's right and why, keep score. */
export function Quiz({ questions, topics, study, freebie }: {
  questions: InterviewQuestion[]; topics: string[]; study: Record<string, { label: string; url: string }>; freebie: Freebie | null;
}) {
  const [topic, setTopic] = useState<string>("All");
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [score, setScore] = useState({ right: 0, answered: 0 });
  const [missed, setMissed] = useState<InterviewQuestion[]>([]);

  const list = useMemo(() => (topic === "All" ? questions : questions.filter((q) => q.topic === topic)), [questions, topic]);
  const done = index >= list.length;
  const q = list[index];

  const choose = (t: string) => { setTopic(t); setIndex(0); setPicked(null); setScore({ right: 0, answered: 0 }); setMissed([]); };
  const answer = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    setScore((s) => ({ right: s.right + (i === q.correct ? 1 : 0), answered: s.answered + 1 }));
    if (i !== q.correct) setMissed((m) => [...m, q]);
  };
  const next = () => { setIndex((i) => i + 1); setPicked(null); };

  return (
    <div className="quiz">
      <div className="quiz-topics" role="tablist" aria-label="Topic">
        {["All", ...topics].map((t) => (
          <button key={t} type="button" role="tab" aria-selected={t === topic} className={`chip${t === topic ? " is-active" : " chip-soft"}`} onClick={() => choose(t)}>
            {t} <span className="muted">{t === "All" ? questions.length : questions.filter((x) => x.topic === t).length}</span>
          </button>
        ))}
      </div>

      {done ? (
        <div className="card quiz-card center" role="status">
          <div className="big-emoji">{score.right === list.length ? "🏆" : score.right >= list.length / 2 ? "💪" : "📚"}</div>
          <h2>You got {score.right} of {list.length} right</h2>
          <p className="muted">{score.right === list.length ? "Perfect score. You're ready." : "Read the explanations again, then try once more."}</p>
          <button className="btn btn-primary" type="button" onClick={() => choose(topic)}>Start again</button>
          {missed.length > 0 && <LearningPath missed={missed} study={study} />}
          {freebie && <div style={{ marginTop: "2rem", textAlign: "left" }}><FreebieCta f={freebie} source="quiz-download" compact /></div>}
        </div>
      ) : (
        <div className="card quiz-card">
          <div className="quiz-meta">
            <span>Question {index + 1} of {list.length}</span>
            <span className="chip chip-soft">{q.topic}</span>
            <span className="chip chip-soft">{q.difficulty}</span>
            <span className="quiz-score">Score {score.right}/{score.answered}</span>
          </div>
          <div className="quiz-bar" aria-hidden="true"><span style={{ width: `${(index / list.length) * 100}%` }} /></div>
          <h2 className="quiz-q">{q.question}</h2>
          <div className="quiz-options">
            {q.options.map((o, i) => {
              const state = picked === null ? "" : i === q.correct ? " is-right" : i === picked ? " is-wrong" : " is-dim";
              return (
                <button key={i} type="button" className={`quiz-option${state}`} onClick={() => answer(i)} disabled={picked !== null} aria-pressed={picked === i}>
                  <span className="quiz-letter">{String.fromCharCode(65 + i)}</span>{o}
                </button>
              );
            })}
          </div>
          {picked !== null && (
            <div className="quiz-explain" role="status">
              <strong>{picked === q.correct ? "Correct." : `Not quite. The answer is ${String.fromCharCode(65 + q.correct)}.`}</strong>
              <div className="prose" dangerouslySetInnerHTML={{ __html: q.explanationHtml }} />
              <button className="btn btn-primary btn-sm" type="button" onClick={next}>{index + 1 < list.length ? "Next question →" : "See my score"}</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** What to study next: the topics answered wrong, weakest first, each with where to read up. */
function LearningPath({ missed, study }: { missed: InterviewQuestion[]; study: Record<string, { label: string; url: string }> }) {
  const byTopic = new Map<string, InterviewQuestion[]>();
  for (const q of missed) byTopic.set(q.topic, [...(byTopic.get(q.topic) ?? []), q]);
  const topics = [...byTopic].sort((a, b) => b[1].length - a[1].length);
  return (
    <div className="learning-path">
      <h3>Your learning path</h3>
      <p className="muted small">Based on your answers, review these next, in this order.</p>
      <ol>
        {topics.map(([t, qs]) => (
          <li key={t}>
            <div className="lp-head">
              <strong>{t}</strong><span className="muted small">{qs.length} missed</span>
              {study[t] && <Link className="link-arrow" href={study[t].url}>Read the {study[t].label} guides →</Link>}
            </div>
            <ul>{qs.map((q) => <li key={q.id}>{q.learnUrl ? <Link href={q.learnUrl}>{q.question}</Link> : q.question}</li>)}</ul>
          </li>
        ))}
      </ol>
    </div>
  );
}
