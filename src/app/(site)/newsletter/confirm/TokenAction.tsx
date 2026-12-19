"use client";

import { useEffect, useRef, useState } from "react";
import { SubscribeForm } from "@/components/SubscribeForm";

/**
 * Confirms or cancels a subscription from an email link. The request is sent from the browser
 * after the page loads, so link scanners in mail clients (which fetch but don't run scripts)
 * can't confirm or unsubscribe anyone by accident.
 */
export function TokenAction({ endpoint, token, ok, failed, retrySource }: {
  endpoint: string; token: string; ok: React.ReactNode; failed: React.ReactNode; retrySource?: string;
}) {
  const [state, setState] = useState<"busy" | "ok" | "failed">(token ? "busy" : "failed");
  const sent = useRef(false);

  useEffect(() => {
    if (!token || sent.current) return;
    sent.current = true;
    fetch(endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) })
      .then((r) => r.json())
      .then((d: { ok: boolean }) => setState(d.ok ? "ok" : "failed"))
      .catch(() => setState("failed"));
  }, [endpoint, token]);

  if (state === "busy") return <p className="lead" role="status">One moment…</p>;
  if (state === "ok") return <>{ok}</>;
  return <>{failed}{retrySource && <SubscribeForm source={retrySource} />}</>;
}
