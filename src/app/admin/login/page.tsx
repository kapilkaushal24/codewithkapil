"use client";

import { LogoMark } from "@/components/LogoMark";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminFetch, ApiError, type Me } from "@/lib/adminApi";

export default function Login() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError(null);
    try {
      const me = await adminFetch<Me>("/api/auth/login", { method: "POST", json: { email: f.get("email"), password: f.get("password") } });
      const next = new URLSearchParams(location.search).get("next");
      const safeNext = next && next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin";
      router.replace(me.mustChangePassword ? "/admin/account?first=1" : safeNext);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 429 ? "Too many attempts. Wait a minute and try again." : (err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="card login-card" onSubmit={submit}>
        <LogoMark animate={false} />
        <h1>Admin sign in</h1>
        {error && <div className="alert alert-error" role="alert">{error}</div>}
        <label>Email<input name="email" type="email" autoComplete="username" required autoFocus /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <button className="btn btn-primary" type="submit" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
        <Link className="muted small" href="/">← Back to site</Link>
      </form>
    </div>
  );
}
