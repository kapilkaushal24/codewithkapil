"use client";

import { useId, useState } from "react";

type State = "idle" | "busy" | "pending" | "confirmed" | "already" | "invalid" | "error" | "limited";

const messages: Record<Exclude<State, "idle" | "busy">, string> = {
  pending: "Almost there — check your inbox and click the confirmation link.",
  confirmed: "You're subscribed. Welcome aboard!",
  already: "You're already subscribed. Thanks for reading!",
  invalid: "That email doesn't look right. Please try again.",
  limited: "Too many tries in a minute. Please wait a moment.",
  error: "Something went wrong. Please try again in a moment.",
};

interface Download { title: string; url: string }

/**
 * Newsletter sign-up. `source` records where on the site the reader signed up.
 * With `freebie` (a download's slug) the reader gets that download: right away when
 * already confirmed, otherwise from the confirmation email.
 */
export function SubscribeForm({ source, freebie, button = "Subscribe" }: { source: string; freebie?: string; button?: string }) {
  const id = useId();
  const [state, setState] = useState<State>("idle");
  const [download, setDownload] = useState<Download | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("busy");
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), website: form.get("website"), source, freebie }),
      });
      if (res.status === 429) return setState("limited");
      const data = (await res.json()) as { state: State; download?: Download };
      setDownload(data.download ?? null);
      setState(data.state);
    } catch {
      setState("error");
    }
  }

  const done = state === "pending" || state === "confirmed" || state === "already";
  if (done) {
    return (
      <div className="subscribe-done" role="status">
        <span className="dot" aria-hidden="true" />
        <div>
          {freebie && state === "pending" ? "Almost there — click the link in the email I just sent you. Your download is on the page it opens." : messages[state]}
          {download && <div><a className="btn btn-primary btn-sm download-btn" href={download.url} download>Download {download.title} ↓</a></div>}
        </div>
      </div>
    );
  }

  return (
    <>
      <form className="subscribe-form" onSubmit={submit}>
        <label className="sr-only" htmlFor={id}>Email address</label>
        <input id={id} type="email" name="email" required placeholder="you@company.com" autoComplete="email" />
        <input type="text" name="website" className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
        <button className="btn btn-primary" type="submit" disabled={state === "busy"}>
          {state === "busy" ? "Sending…" : button}
        </button>
      </form>
      {state !== "idle" && state !== "busy" && <p className="form-note err" role="alert">{messages[state]}</p>}
    </>
  );
}
