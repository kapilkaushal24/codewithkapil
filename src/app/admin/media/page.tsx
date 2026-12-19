"use client";

import { useCallback, useEffect, useState } from "react";
import { adminFetch } from "@/lib/adminApi";
import { CopyButton } from "@/components/Client";
import { useAdmin } from "../AdminShell";

interface MediaFile { url: string; name: string; size: number; modified: string; isImage: boolean }

export default function Media() {
  const { flash } = useAdmin();
  const [files, setFiles] = useState<MediaFile[] | null>(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => adminFetch<MediaFile[]>("/api/admin/media").then(setFiles).catch(() => {}), []);
  useEffect(() => { document.title = "Media library · Admin"; load(); }, [load]);

  async function upload(list: FileList | File[]) {
    const items = [...list];
    if (!items.length) return;
    const body = new FormData();
    items.forEach((f) => body.append("files", f));
    setBusy(true);
    try {
      const r = await adminFetch<{ urls: string[]; skipped: string[] }>("/api/admin/media", { method: "POST", body });
      flash(r.skipped.length ? `Uploaded ${r.urls.length}. Skipped ${r.skipped.join(", ")} (file type not allowed).` : `Uploaded ${r.urls.length} file${r.urls.length === 1 ? "" : "s"}.`, r.skipped.length ? "error" : "ok");
      await load();
    } catch (e) { flash((e as Error).message, "error"); } finally { setBusy(false); }
  }

  async function remove(f: MediaFile) {
    if (!confirm(`Delete ${f.name}? Pages using it will show a broken image.`)) return;
    try { await adminFetch(`/api/admin/media?url=${encodeURIComponent(f.url)}`, { method: "DELETE" }); flash("File deleted."); await load(); }
    catch (e) { flash((e as Error).message, "error"); }
  }

  return (
    <>
      <div className="admin-head"><h1>🖼️ Media library <span className="muted small">{files?.length ?? ""}</span></h1></div>
      <div className={`card upload-box${over ? " over" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragEnter={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); upload(e.dataTransfer.files); }}>
        <p><strong>Upload images or files</strong> <span className="muted small">— PNG, JPG, WebP, GIF, SVG, PDF, ZIP, MP4. Drag &amp; drop works too.</span></p>
        <input type="file" multiple disabled={busy} aria-label="Choose files to upload" onChange={(e) => { if (e.target.files) upload(e.target.files); e.target.value = ""; }} />
        {busy && <span className="muted small">Uploading…</span>}
      </div>
      <p className="muted small">Click “Copy URL” and paste it into any image field, or into Markdown as <code>![alt](url)</code>. Built-in images live in the project&apos;s <code>public/images</code> folder.</p>
      {files && files.length === 0 && <div className="card empty"><h3>No uploads yet</h3><p className="muted">Drop a file above to add the first one.</p></div>}
      <div className="media-grid">
        {files?.map((f) => (
          <div key={f.url} className="card media-item">
            {f.isImage ? <img src={f.url} alt="" loading="lazy" /> : <div className="file-icon">📄</div>}
            <div className="media-meta">
              <span className="small" title={f.name}>{f.name}</span>
              <span className="muted small">{Math.max(1, Math.round(f.size / 1024))} KB</span>
              <div className="row-gap">
                <CopyButton text={f.url} label="Copy URL" />
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => remove(f)}>Delete</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
