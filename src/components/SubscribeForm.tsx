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

/** Newsletter sign-up. `source` records where on the site the reader signed up. */
export function SubscribeForm({ source }: { source: string }) {
  const id = useId();
  const [state, setState] = useState<State>("idle");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setState("busy");
    try {
      const res = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: form.get("email"), website: form.get("website"), source }),
      });
      if (res.status === 429) return setState("limited");
      const data = (await res.json()) as { state: State };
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
        {messages[state]}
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
          {state === "busy" ? "Subscribing…" : "Subscribe"}
        </button>
      </form>
      {state !== "idle" && state !== "busy" && <p className="form-note err" role="alert">{messages[state]}</p>}
    </>
  );
}
