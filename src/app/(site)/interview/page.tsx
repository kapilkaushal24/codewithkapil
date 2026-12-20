import type { Metadata } from "next";
import { pageMeta } from "@/lib/seo";
import { api, getSite } from "@/lib/api";
import type { Freebie, InterviewQuestion } from "@/lib/types";
import { FreebieCta } from "@/components/Bits";
import { Quiz } from "./Quiz";

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSite();
  return pageMeta({ path: "/interview", title: ".NET, Azure and AI interview questions", description: s.interviewIntro });
}

/** `code` in a question becomes real code text. */
const inlineCode = (text: string) => text.split("`").map((part, i) => (i % 2 ? <code key={i}>{part}</code> : part));

export default async function Interview() {
  const [{ settings: s }, d] = await Promise.all([getSite(), api<{ questions: InterviewQuestion[]; topics: string[]; study: Record<string, { label: string; url: string }>; freebie: Freebie | null }>("/api/interview")]);
  return (
    <>
      <section className="page-head container">
        <div className="eyebrow">Free interview prep · {d.questions.length} questions · {d.topics.length} topics</div>
        <h1>Practise for your next <span className="serif">interview</span></h1>
        <p className="lead">{s.interviewIntro}</p>
      </section>
      {d.freebie && s.navNewsletter && (
        <section className="container section-tight narrow">
          <FreebieCta f={d.freebie} source="interview-top" compact />
        </section>
      )}
      <section className="container section-tight narrow">
        {d.questions.length === 0
          ? <div className="card empty"><h3>Questions are on their way</h3><p className="muted">Check back soon.</p></div>
          : <Quiz questions={d.questions} topics={d.topics} study={d.study} freebie={s.navNewsletter ? d.freebie : null} />}
      </section>
      {d.questions.length > 0 && (
        <section className="container section narrow">
          <div className="section-head"><h2>Every question, <span className="serif">with answers</span></h2></div>
          <p className="muted">Rather read than be quizzed? Open any question for the answer and why it is right.</p>
          {d.topics.map((t) => (
            <div key={t} className="qa-topic">
              <h3>{t} interview questions</h3>
              <div className="faq">
                {d.questions.filter((q) => q.topic === t).map((q) => (
                  <details key={q.id}>
                    <summary><span>{inlineCode(q.question)}</span></summary>
                    <div className="prose"><p><strong>{inlineCode(q.options[q.correct])}</strong></p><div dangerouslySetInnerHTML={{ __html: q.explanationHtml }} /></div>
                  </details>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
