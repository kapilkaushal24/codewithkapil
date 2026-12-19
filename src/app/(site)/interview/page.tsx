import type { Metadata } from "next";
import { api, getSite } from "@/lib/api";
import type { Freebie, InterviewQuestion } from "@/lib/types";
import { FreebieCta } from "@/components/Bits";
import { Quiz } from "./Quiz";

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSite();
  return { title: "Interview prep", description: s.interviewIntro };
}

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
    </>
  );
}
