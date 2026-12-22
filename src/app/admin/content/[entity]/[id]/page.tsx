"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { adminFetch, ApiError, type FieldSchema } from "@/lib/adminApi";
import { useAdmin } from "../../../AdminShell";
import { MarkdownEditor } from "./MarkdownEditor";

type Values = Record<string, unknown>;
interface ItemPayload {
  values: Values; label: string | null; secrets: Record<string, boolean>;
  lookups: Record<string, { id: number; label: string }[]>; publicUrl: string | null; audience: number | null;
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

export default function EditPage() {
  const { entity, id: idParam } = useParams<{ entity: string; id: string }>();
  const router = useRouter();
  const { schema, flash } = useAdmin();
  const et = schema.find((e) => e.key === entity);
  const isNew = idParam === "new";
  const id = isNew ? 0 : Number(idParam);

  const [data, setData] = useState<ItemPayload | null>(null);
  const [values, setValues] = useState<Values>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [missing, setMissing] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const apply = useCallback((d: ItemPayload) => { setData(d); setValues(d.values); setErrors({}); setDirty(false); }, []);
  const load = useCallback(async () => apply(await adminFetch<ItemPayload>(`/api/admin/content/${entity}/${id}`)), [entity, id, apply]);

  useEffect(() => {
    adminFetch<ItemPayload>(`/api/admin/content/${entity}/${id}`).then(apply).catch((e) => setMissing(e instanceof ApiError && e.status === 404));
  }, [entity, id, apply]);
  useEffect(() => { if (et) document.title = `${isNew ? `New ${et.singular}` : data?.label ?? et.title} · Admin`; }, [et, isNew, data?.label]);

  // Ctrl/Cmd + S saves; leaving with unsaved changes asks first.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); formRef.current?.requestSubmit(); } };
    const onLeave = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    addEventListener("keydown", onKey); addEventListener("beforeunload", onLeave);
    return () => { removeEventListener("keydown", onKey); removeEventListener("beforeunload", onLeave); };
  }, [dirty]);

  if (missing) return <div className="card empty"><h3>That item doesn&apos;t exist (any more)</h3><Link href={`/admin/content/${entity}`}>Back to the list</Link></div>;
  if (!et || !data) return <p className="muted">Loading…</p>;

  const isSettings = et.key === "settings";
  const groups = [...new Set(et.fields.map((f) => f.group))];
  const set = (name: string, v: unknown) => { setValues((old) => ({ ...old, [name]: v })); setDirty(true); };

  async function save(after?: "list" | "new") {
    setSaving(true); setErrors({});
    try {
      const body = Object.fromEntries(et!.fields.filter((f) => !f.readOnly).map((f) => [f.name, f.kind === "Password" && values[f.name] === null ? null : values[f.name] ?? ""]));
      const res = await adminFetch<{ id: number; message: string }>(
        isNew ? `/api/admin/content/${et!.key}` : `/api/admin/content/${et!.key}/${id}`,
        { method: isNew ? "POST" : "PUT", json: body });
      flash(res.message);
      setDirty(false);
      if (after === "list") router.push(isSettings ? "/admin/content/settings/1" : `/admin/content/${et!.key}`);
      else if (after === "new") { if (isNew) await load(); else router.push(`/admin/content/${et!.key}/new`); }
      else if (isNew) router.replace(`/admin/content/${et!.key}/${res.id}`);
      else await load();
    } catch (e) {
      if (e instanceof ApiError && e.data?.errors) { setErrors(e.data.errors); flash("Please fix the highlighted fields.", "error"); }
      else flash((e as Error).message, "error");
    } finally { setSaving(false); }
  }

  async function remove() {
    if (!confirm(`Delete “${data!.label}”? This can't be undone.`)) return;
    try {
      const r = await adminFetch<{ message: string }>(`/api/admin/content/${et!.key}/${id}`, { method: "DELETE" });
      setDirty(false); flash(r.message); router.push(`/admin/content/${et!.key}`);
    } catch (e) { flash((e as Error).message, "error"); }
  }

  const otherErrors = Object.entries(errors).filter(([k]) => !et.fields.some((f) => f.name === k));

  return (
    <>
      <div className="admin-head">
        <div>
          {!isSettings && <Link className="small" href={`/admin/content/${et.key}`}>← {et.title}</Link>}
          <h1>{isSettings ? "⚙️ Site settings" : isNew ? `New ${et.singular}` : data.label}</h1>
        </div>
        <div className="row-gap">
          {data.publicUrl && <a className="btn btn-ghost btn-sm" href={data.publicUrl} target="_blank" rel="noopener">View on site ↗</a>}
        </div>
      </div>

      {(Object.keys(errors).length > 0) && (
        <div className="alert alert-error">Please fix the highlighted fields.{otherErrors.map(([k, v]) => <div key={k}>{v}</div>)}</div>
      )}

      {isSettings && groups.length > 1 && (
        <nav className="group-tabs">{groups.map((g) => <a key={g} href={`#g-${slug(g)}`}>{g}</a>)}</nav>
      )}

      <form ref={formRef} className="admin-form" onSubmit={(e) => { e.preventDefault(); save(); }}>
        {groups.map((g) => (
          <fieldset key={g} className="card group" id={`g-${slug(g)}`}>
            {groups.length > 1 && <legend>{g}</legend>}
            {et.fields.filter((f) => f.group === g).map((f) => (
              <Field key={f.name} f={f} value={values[f.name]} error={errors[f.name]} onChange={(v) => set(f.name, v)}
                onFile={(text) => { // a loaded .md file with a "# Heading" fills an empty title
                  const h = /^#\s+(.+)$/m.exec(text)?.[1]?.replace(/[*_`]/g, "").trim();
                  if (h && "title" in values && !String(values.title ?? "").trim()) set("title", h);
                }}
                options={data.lookups[f.name]} hasSecret={data.secrets[f.name]} />
            ))}
          </fieldset>
        ))}
        <div className="save-bar">
          <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
          {!isSettings && <button className="btn btn-ghost" type="button" disabled={saving} onClick={() => save("list")}>Save &amp; back to list</button>}
          {!isSettings && et.canCreate && <button className="btn btn-ghost" type="button" disabled={saving} onClick={() => save("new")}>Save &amp; add another</button>}
          <span className="muted small">{dirty ? "Unsaved changes · " : ""}Ctrl + S saves</span>
        </div>
      </form>

      {et.key === "issues" && !isNew && <SendBox id={id} subject={String(values.subject ?? "")} audience={data.audience ?? 0} sentAt={data.values.sentAt as string | null} sentCount={Number(data.values.sentCount ?? 0)} dirty={dirty} onSent={load} />}

      {!isNew && et.canDelete && (
        <div className="danger-zone">
          <button className="btn btn-danger btn-sm" type="button" onClick={remove}>Delete this {et.singular}</button>
          {et.key === "courses" && <span className="muted small">Its modules and lessons are deleted too.</span>}
          {et.key === "categories" && <span className="muted small">Posts in it are kept, without a category.</span>}
        </div>
      )}
    </>
  );
}

function Field({ f, value, error, onChange, options, hasSecret, onFile }: {
  f: FieldSchema; value: unknown; error?: string; onChange: (v: unknown) => void;
  options?: { id: number; label: string }[]; hasSecret?: boolean; onFile?: (text: string) => void;
}) {
  const id = `f-${f.name}`;
  const wide = f.kind === "Markdown" || f.kind === "TextArea";
  const str = value === null || value === undefined ? "" : String(value);
  const { flash } = useAdmin();

  if (f.type === "bool") {
    return (
      <div className={`field${error ? " has-error" : ""}`}>
        <label className="check"><input type="checkbox" checked={value === true} disabled={f.readOnly} onChange={(e) => onChange(e.target.checked)} /><span>{f.label}</span></label>
        {f.help && <span className="help">{f.help}</span>}
      </div>
    );
  }

  let input: React.ReactNode;
  if (f.readOnly) {
    input = <div className={`readonly${f.kind === "TextArea" ? " pre" : ""}`}>{f.type === "datetime" && str ? str.replace("T", " ") : str || "—"}</div>;
  } else if (f.kind === "Markdown") {
    const load = async (file: File) => {
      if (file.size > 1024 * 1024) { flash(`${file.name} is over 1 MB. Pick a smaller file.`, "error"); return; }
      const text = (await file.text()).replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
      onChange(text); onFile?.(text);
      flash(`Loaded ${file.name}. Press Save to keep it.`);
    };
    input = (
      <>
        <div className="md-load">
          <label className="btn btn-ghost btn-sm">
            Load a .md file
            <input type="file" accept=".md,.markdown,.txt,text/markdown,text/plain" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) load(file); e.target.value = ""; }} />
          </label>
          <span className="help">Replaces the text below with the file&apos;s text.</span>
        </div>
        <MarkdownEditor id={id} value={str} onChange={onChange} />
      </>
    );
  } else if (f.kind === "TextArea") {
    input = <textarea id={id} rows={4} value={str} onChange={(e) => onChange(e.target.value)} />;
  } else if (f.kind === "Image" || f.kind === "File") {
    const upload = async (file: File) => {
      const body = new FormData(); body.append("files", file);
      try {
        const r = await adminFetch<{ urls: string[]; skipped: string[] }>("/api/admin/media", { method: "POST", body });
        if (r.urls[0]) onChange(r.urls[0]); else flash(`${file.name}: file type not allowed.`, "error");
      } catch (e) { flash((e as Error).message, "error"); }
    };
    input = (
      <div className="image-field">
        {str && f.kind === "Image" && <img src={str} alt="" />}
        <div>
          <input id={id} value={str} placeholder="/uploads/… or https://…" onChange={(e) => onChange(e.target.value)} />
          <input type="file" accept={f.kind === "Image" ? "image/*" : ".pdf,.zip,image/*"} aria-label={`Upload ${f.label}`} onChange={(e) => { const file = e.target.files?.[0]; if (file) upload(file); e.target.value = ""; }} />
        </div>
      </div>
    );
  } else if (f.kind === "Color") {
    input = (
      <div className="color-field">
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(str) ? str : "#000000"} onChange={(e) => onChange(e.target.value)} aria-label={`${f.label} picker`} />
        <input id={id} value={str} onChange={(e) => onChange(e.target.value)} />
      </div>
    );
  } else if (f.kind === "Password") {
    // null = remove the saved value when the form is saved
    const removing = value === null;
    input = (
      <>
        <div className="secret-field">
          <input id={id} type="password" autoComplete="new-password" value={str} placeholder={removing ? "Removed when you save" : hasSecret ? "•••••• (leave empty to keep)" : ""} onChange={(e) => onChange(e.target.value)} />
          {hasSecret && f.isNullable && <button type="button" className="btn btn-ghost btn-sm" aria-label={`${removing ? "Keep" : "Remove"} saved ${f.label}`} onClick={() => onChange(removing ? "" : null)}>{removing ? "Keep it" : "Remove saved"}</button>}
        </div>
        {removing && <span className="help" role="status">Press Save to remove the saved value.</span>}
      </>
    );
  } else if (f.kind === "Lookup") {
    input = (
      <>
        <select id={id} value={str} onChange={(e) => onChange(e.target.value)}>
          {(f.isNullable || !str || str === "0") && <option value="">— none —</option>}
          {(options ?? []).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
        {!options?.length && <span className="help">Create a {f.lookup?.replace(/s$/, "")} first.</span>}
      </>
    );
  } else if (f.type === "enum") {
    input = <select id={id} value={str} onChange={(e) => onChange(e.target.value)}>{(f.enumValues ?? []).map((n) => <option key={n} value={n}>{n}</option>)}</select>;
  } else if (f.type === "datetime") {
    input = <input id={id} type="datetime-local" value={str} onChange={(e) => onChange(e.target.value)} />;
  } else if (f.type === "number") {
    input = <input id={id} type="number" step="any" value={str} onChange={(e) => onChange(e.target.value)} />;
  } else {
    input = <input id={id} value={str} onChange={(e) => onChange(e.target.value)} />;
  }

  return (
    <div className={`field${wide ? " wide" : ""}${error ? " has-error" : ""}`}>
      <label htmlFor={id}>{f.label}{f.required && <span className="req">*</span>}</label>
      {input}
      {f.help && <span className="help">{f.help}</span>}
      {error && <span className="err">{error}</span>}
    </div>
  );
}

function SendBox({ id, subject, audience, sentAt, sentCount, dirty, onSent }: {
  id: number; subject: string; audience: number; sentAt: string | null; sentCount: number; dirty: boolean; onSent: () => Promise<void>;
}) {
  const { flash } = useAdmin();
  const [busy, setBusy] = useState(false);
  async function send(test: boolean) {
    if (dirty) { flash("Save the issue first — the saved version is what gets emailed.", "error"); return; }
    if (!test && !confirm(`Email “${subject}” to ${audience} subscribers now? This can't be undone.`)) return;
    setBusy(true);
    try {
      const r = await adminFetch<{ message: string }>(`/api/admin/issues/${id}/send?test=${test}`, { method: "POST" });
      flash(r.message); await onSent();
    } catch (e) { flash((e as Error).message, "error"); } finally { setBusy(false); }
  }
  return (
    <div className="card group send-box">
      <h2>📨 Email this issue</h2>
      {sentAt && <p className="muted">Already emailed on {sentAt.replace("T", " ")} UTC to {sentCount} subscribers.</p>}
      <p>{sentAt ? <>Use this only to send it again.</> : <>Ticking <strong>Published</strong> and saving emails this issue to <strong>{audience}</strong> confirmed subscribers automatically, once. Send yourself a test first.</>} Each email has an unsubscribe link.</p>
      <div className="row-gap">
        <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => send(true)}>Send a test to me</button>
        <button className="btn btn-primary" type="button" disabled={busy || audience === 0} onClick={() => send(false)}>{sentAt ? `Email again to ${audience}` : `Email now to ${audience}`} subscribers</button>
      </div>
    </div>
  );
}

