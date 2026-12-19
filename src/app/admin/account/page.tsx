"use client";

import { useEffect, useState } from "react";
import { adminFetch, type Me } from "@/lib/adminApi";
import { useAdmin } from "../AdminShell";

export default function Account() {
  const { me, refreshMe } = useAdmin();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  useEffect(() => { document.title = "Account · Admin"; }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form));
    setError(null); setDone(null);
    try {
      await adminFetch<Me>("/api/admin/account", { method: "PUT", json: f });
      form.reset();
      await refreshMe();
      setDone("Account updated. Use the new details next time you sign in.");
    } catch (err) { setError((err as Error).message); }
  }

  return (
    <>
      <div className="admin-head"><h1>Account</h1></div>
      {me.mustChangePassword && <div className="alert alert-warn">You&apos;re using the starting password. Please choose a new one now.</div>}
      {error && <div className="alert alert-error" role="alert">{error}</div>}
      {done && <div className="alert alert-ok" role="status">{done}</div>}
      <form className="card admin-form narrow-form" onSubmit={submit}>
        <label>Sign-in email<input name="email" type="email" defaultValue={me.email} required /></label>
        <label>New password <span className="muted small">(leave empty to keep the current one)</span><input name="newPassword" type="password" autoComplete="new-password" minLength={10} /></label>
        <label>Repeat new password<input name="confirm" type="password" autoComplete="new-password" /></label>
        <label>Current password<input name="current" type="password" autoComplete="current-password" required /></label>
        <button className="btn btn-primary" type="submit">Save</button>
      </form>
    </>
  );
}
