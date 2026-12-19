"use client";

import Link from "next/link";
import { useState } from "react";

type Errors = Partial<Record<"name" | "email" | "subject" | "message" | "form", string>>;

export function ContactForm({ intents, intent, subject }: { intents: string[]; intent: string; subject: string }) {
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Errors>({});

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true); setErrors({});
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (res.status === 429) return setErrors({ form: "Too many messages in a minute. Please wait a moment and try again." });
      const data = await res.json();
      if (!res.ok) return setErrors(data.errors ?? { form: "Please check the form and try again." });
      setSent(true);
    } catch {
      setErrors({ form: "Something went wrong. Please try again in a moment." });
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div className="center" role="status">
        <div className="big-emoji">✅</div>
        <h2>Message sent</h2>
        <p className="muted">Thanks! I&apos;ll get back to you soon.</p>
        <Link className="btn btn-ghost" href="/blog">Read the blog meanwhile</Link>
      </div>
    );
  }

  const err = (k: keyof Errors) => errors[k] && <span className="err">{errors[k]}</span>;
  return (
    <form onSubmit={submit} noValidate>
      {intents.length > 0 && (
        <fieldset className="intents">
          <legend>What&apos;s this about?</legend>
          {intents.map((i) => (
            <label key={i} className="intent"><input type="radio" name="intent" value={i} defaultChecked={i === intent} /><span>{i}</span></label>
          ))}
        </fieldset>
      )}
      <div className="field-row">
        <label>Name<input name="name" autoComplete="name" required maxLength={100} aria-invalid={!!errors.name} />{err("name")}</label>
        <label>Email<input name="email" type="email" autoComplete="email" required maxLength={254} aria-invalid={!!errors.email} />{err("email")}</label>
      </div>
      <label>Subject<input name="subject" defaultValue={subject} required maxLength={200} aria-invalid={!!errors.subject} />{err("subject")}</label>
      <label>Message<textarea name="message" rows={7} required maxLength={5000} aria-invalid={!!errors.message} />{err("message")}</label>
      <input type="text" name="website" className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {errors.form && <p className="err" role="alert">{errors.form}</p>}
      <button className="btn btn-primary btn-lg" type="submit" disabled={busy}>{busy ? "Sending…" : "Send message"}</button>
    </form>
  );
}
