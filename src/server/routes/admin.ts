import "server-only";
import { randomBytes } from "node:crypto";
import { insert, isForeignKeyViolation, isUniqueViolation, one, onLiveData, sql, update } from "../db";
import { createSession, hashPassword, SESSION_COOKIE, SESSION_DAYS, sessionSecret, verifyPassword } from "../auth";
import { emailProvider, emailServiceName, mailer, sendEmail } from "../email";
import { issueEmail, testEmail } from "../email-template";
import { markdownHtml } from "../markdown";
import { ENTITIES, findEntity, rowLabel, type EntityDef, type FieldDef } from "../registry";
import { getSettings, invalidateCache } from "../site";
import { deleteUpload, isImage, MAX_UPLOAD_BYTES, saveUpload } from "../storage";
import { badRequest, baseUrl, HttpError, iso, isEmail, notFound, slugify } from "../util";
import { visitReport } from "../visits";
import type { Route } from "../router";

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

// ── Helpers for the generic content screens ──

const pad = (n: number) => String(n).padStart(2, "0");
/** UTC "yyyy-MM-ddTHH:mm", the value a datetime-local input expects. */
function inputDate(v: unknown) {
  if (v == null) return null;
  const d = v instanceof Date ? v : new Date(String(v));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const shortDate = (v: unknown) => { const d = new Date(String(v instanceof Date ? v.toISOString() : v)); return `${pad(d.getUTCDate())} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };

function display(v: unknown, fd: FieldDef, lookup?: Map<number, string>) {
  if (v == null) return "—";
  if (typeof v === "boolean") return v ? "✔" : "—";
  if (fd.type === "datetime") return shortDate(v);
  if (lookup) return lookup.get(Number(v)) ?? "—";
  if (fd.kind === "Password") return v ? "••••" : "—";
  const s = String(v);
  return s.length > 70 ? `${s.slice(0, 70)}…` : s;
}

async function loadAll(e: EntityDef) {
  return sql<Row>(`select * from ${e.table} order by ${e.orderBy}, id desc`);
}

/** id → label for every lookup an entity's fields use. Modules show as "Course › Module". */
async function lookups(e: EntityDef) {
  const result = new Map<string, Map<number, string>>();
  for (const fd of e.fields) {
    if (!fd.lookup || result.has(fd.lookup)) continue;
    let rows: Row[];
    if (fd.lookup === "modules") {
      rows = await sql<Row>(`select m.id, c.title || ' › ' || m.title as label from modules m join courses c on c.id = m."courseId" order by c."sortOrder", m."sortOrder"`);
    } else {
      const target = findEntity(fd.lookup)!;
      rows = (await loadAll(target)).map((r) => ({ id: r.id, label: rowLabel(r) }));
    }
    result.set(fd.lookup, new Map(rows.map((r) => [Number(r.id), String(r.label)])));
  }
  return result;
}

const label = async (e: EntityDef, row: Row) => {
  if (e.key === "modules") {
    const c = await one<Row>(`select title from courses where id = $1`, [row.courseId]);
    return c ? `${c.title} › ${row.title}` : row.title;
  }
  return rowLabel(row);
};

function defaults(e: EntityDef) {
  const row: Row = { id: 0 };
  for (const fd of e.fields) row[fd.name] = typeof fd.default === "function" ? fd.default() : fd.default ?? null;
  return row;
}

function values(e: EntityDef, row: Row) {
  const d: Row = { id: row.id };
  for (const fd of e.fields) {
    const v = row[fd.name];
    d[fd.name] = fd.kind === "Password" ? "" : fd.type === "datetime" ? inputDate(v) : v;
  }
  return d;
}

/** Turns the admin form's JSON into column values. Fields that are not sent keep their value; an empty password keeps the stored one, null removes it. */
function bind(e: EntityDef, input: Row, creating = false) {
  const out: Row = {};
  const errors: Record<string, string> = {};
  for (const fd of e.fields) {
    if (fd.readOnly) continue;
    if (!(fd.name in input)) {
      if (creating && fd.required && fd.kind !== "Password") errors[fd.name] = `${fd.label} is required.`;
      continue;
    }
    const rawValue = input[fd.name];
    if (fd.type === "bool") { out[fd.name] = rawValue === true || rawValue === "true"; continue; }
    const raw = rawValue == null ? "" : String(rawValue).trim();
    if (fd.kind === "Password" && !raw) { if (rawValue === null && fd.nullable) out[fd.name] = null; continue; }
    if (!raw) {
      if (fd.required) errors[fd.name] = `${fd.label} is required.`;
      else out[fd.name] = fd.nullable || fd.default === null ? null : fd.type === "int" ? 0 : "";
      continue;
    }
    if (fd.type === "int") {
      if (!/^-?\d+$/.test(raw)) { errors[fd.name] = `“${raw}” is not a valid value for ${fd.label}.`; continue; }
      out[fd.name] = Number(raw);
    } else if (fd.type === "datetime") {
      const d = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(raw) ? raw : `${raw}Z`);
      if (isNaN(d.getTime())) { errors[fd.name] = `“${raw}” is not a valid date for ${fd.label}.`; continue; }
      out[fd.name] = d;
    } else if (fd.type === "enum") {
      if (!fd.enumValues!.includes(raw)) { errors[fd.name] = `“${raw}” is not a valid value for ${fd.label}.`; continue; }
      out[fd.name] = raw;
    } else {
      if (fd.email && !isEmail(raw)) { errors[fd.name] = "Enter a valid email address."; continue; }
      out[fd.name] = raw;
    }
  }
  return { out, errors };
}

/** Fills empty slugs and other derived values before saving. */
function normalize(e: EntityDef, current: Row, out: Row) {
  const merged = { ...current, ...out };
  if (e.fields.some((fd) => fd.name === "slug")) {
    const source = String(merged.slug || merged[e.slugFrom ?? "title"] || randomBytes(4).toString("hex"));
    out.slug = slugify(source) || randomBytes(4).toString("hex");
  }
  if (e.key === "subscribers" && out.email) out.email = String(out.email).toLowerCase();
}

async function publicUrl(e: EntityDef, row: Row) {
  switch (e.key) {
    case "posts": return `/blog/${row.slug}`;
    case "courses": return `/courses/${row.slug}`;
    case "issues": return `/newsletter/${row.slug}`;
    case "settings": return "/";
    case "lessons": {
      const c = await one<Row>(`select c.slug from modules m join courses c on c.id = m."courseId" where m.id = $1`, [row.moduleId]);
      return c ? `/courses/${c.slug}/${row.slug}` : null;
    }
    default: return null;
  }
}

/** Emails one issue to a list of people. Returns how many were sent, or null when no email service is set up. */
async function emailIssue(s: Awaited<ReturnType<typeof getSettings>>, root: string, issue: Row, audience: Row[]) {
  const html = markdownHtml(issue.content).replaceAll('href="/', `href="${root}/`).replaceAll('src="/', `src="${root}/`);
  const m = mailer(s);
  if (!m) {
    console.warn(`[email] Email is not configured. Issue '${issue.subject}' was not sent to ${audience.length} subscribers.`);
    return null;
  }
  let sent = 0;
  try {
    for (const sub of audience) {
      const email = issueEmail(s, root, { subject: issue.subject, slug: issue.slug, preview: issue.preview }, html, sub.token);
      if (await m.send(sub.email, email, { unsubscribe: `${root}/newsletter/unsubscribe?token=${sub.token}` })) sent++;
    }
  } finally { m.close(); }
  return sent;
}
const subscriberList = () => sql<Row>(`select email, token from subscribers where confirmed and not unsubscribed order by id`);

/**
 * Publishing an issue emails it to subscribers, once. Only the moment it goes from unpublished to published counts,
 * and only if it was never emailed: later edits, re-publishing, and issues that were already live never send again.
 */
async function emailOnPublish(req: Request, before: Row, saved: Row) {
  if (before.isPublished || !saved.isPublished || saved.sentAt) return "";
  // Claim the issue first, so two quick saves can't both send it
  const claimed = await sql<Row>(`update issues set "sentAt" = now() where id = $1 and "sentAt" is null returning id`, [saved.id]);
  if (!claimed.length) return "";
  const s = await getSettings();
  const audience = await subscriberList();
  const sent = await emailIssue(s, baseUrl(s.siteUrl, req), saved, audience);
  if (sent == null) {
    await sql(`update issues set "sentAt" = null where id = $1`, [saved.id]);
    return " It's published, but email isn't set up, so nobody was emailed. Add a Resend key or SMTP details in Settings → Email, then use “Email now” below.";
  }
  await sql(`update issues set "sentCount" = $1 where id = $2`, [sent, saved.id]);
  return sent === audience.length
    ? ` Published and emailed to ${sent} ${sent === 1 ? "subscriber" : "subscribers"}.`
    : ` Published, but only ${sent} of ${audience.length} emails went out. Check the email settings.`;
}

async function save(entity: string, id: number | null, input: Row, req?: Request) {
  const e = findEntity(entity);
  if (!e) throw notFound();
  let current: Row;
  if (id != null) {
    const found = await one<Row>(`select * from ${e.table} where id = $1`, [id]);
    if (!found) throw notFound();
    current = found;
  } else {
    if (e.canCreate === false) throw notFound();
    current = defaults(e);
  }
  const { out, errors } = bind(e, input, id == null);
  if (Object.keys(errors).length) throw badRequest({ errors });
  normalize(e, current, out);
  if (e.key === "guides") out.updatedAt = new Date();
  let newId = id;
  try {
    if (id == null) {
      const row = { ...current, ...out };
      delete row.id;
      if (e.key === "subscribers") row.token = randomBytes(16).toString("hex");
      newId = await insert(e.table, row);
    } else {
      await update(e.table, id, out);
    }
  } catch (err) {
    if (isUniqueViolation(err)) throw badRequest({ errors: { [e.key === "subscribers" ? "email" : "slug"]: "That slug (or email) is already used by another item. Choose a different one." } });
    if (isForeignKeyViolation(err)) throw badRequest({ errors: { _: "A linked item no longer exists. Pick another one." } });
    throw err;
  }
  invalidateCache();
  const saved = (await one<Row>(`select * from ${e.table} where id = $1`, [newId]))!;
  const l = await label(e, saved);
  const emailed = e.key === "issues" && req ? await emailOnPublish(req, current, saved) : "";
  return { id: newId, label: l, message: `Saved ${l}.${emailed}` };
}

function sessionCookie(value: string, req: Request, maxAge: number) {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

const csvCell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (s && "=+-@".includes(s[0])) s = `'${s}`; // avoid spreadsheet formula injection
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** The database is shared with the live site, but uploaded files are stored at Netlify. */
const FILES_ONLINE = "Files are stored on the live site. Open its admin panel to upload or delete them.";

export const adminRoutes: Route[] = [
  // ── Sign-in ──
  ["POST", "/api/auth/login", { limit: true }, async ({ req, json }) => {
    const body = await json<{ email?: string; password?: string }>();
    const user = await one<Row>(`select * from admin_users where email = $1`, [(body.email ?? "").trim().toLowerCase()]);
    if (!user || !verifyPassword(body.password ?? "", user.passwordHash)) {
      await new Promise((r) => setTimeout(r, 400));
      throw badRequest({ error: "Wrong email or password." });
    }
    const value = createSession({ id: user.id, email: user.email }, await sessionSecret());
    return Response.json({ email: user.email, mustChangePassword: user.mustChangePassword }, {
      headers: { "set-cookie": sessionCookie(value, req, SESSION_DAYS * 86400), "cache-control": "no-store" },
    });
  }],

  ["POST", "/api/auth/logout", {}, async ({ req }) =>
    Response.json({ ok: true }, { headers: { "set-cookie": sessionCookie("", req, 0) } })],

  ["GET", "/api/auth/me", {}, async ({ session }) => {
    if (!session) throw new HttpError(401, { error: "Please sign in." });
    const u = await one<Row>(`select email, "mustChangePassword" from admin_users where id = $1`, [session.uid]);
    if (!u) throw new HttpError(401, { error: "Please sign in." });
    return { email: u.email, mustChangePassword: u.mustChangePassword, liveData: onLiveData() };
  }],

  ["PUT", "/api/admin/account", { auth: true }, async ({ session, json }) => {
    const body = await json<{ email?: string; current?: string; newPassword?: string; confirm?: string }>();
    const u = await one<Row>(`select * from admin_users where id = $1`, [session!.uid]);
    if (!u) throw new HttpError(401, { error: "Please sign in." });
    if (!verifyPassword(body.current ?? "", u.passwordHash)) throw badRequest({ error: "Your current password is not correct." });
    const changes: Row = {};
    if (body.newPassword?.trim()) {
      if (body.newPassword.length < 10) throw badRequest({ error: "Use at least 10 characters for the new password." });
      if (body.newPassword !== body.confirm) throw badRequest({ error: "The new passwords don't match." });
      changes.passwordHash = hashPassword(body.newPassword);
      changes.mustChangePassword = false;
    }
    if (body.email?.trim()) {
      const email = body.email.trim().toLowerCase();
      if (!isEmail(email)) throw badRequest({ error: "Enter a valid email address." });
      changes.email = email;
    }
    try { await update("admin_users", u.id, changes); } catch (err) {
      if (isUniqueViolation(err)) throw badRequest({ error: "That email is already used by another admin." });
      throw err;
    }
    return { email: changes.email ?? u.email, mustChangePassword: changes.mustChangePassword ?? u.mustChangePassword };
  }],

  // ── Dashboard ──
  ["GET", "/api/admin/dashboard", { auth: true }, async () => {
    const counts = (await one<Row>(`select
      (select count(*)::int from posts where "isPublished") as posts,
      (select count(*)::int from posts where not "isPublished") as drafts,
      (select count(*)::int from courses where status = 'Active') as courses,
      (select count(*)::int from lessons where "isPublished") as lessons,
      (select count(*)::int from subscribers where confirmed and not unsubscribed) as subscribers,
      (select count(*)::int from subscribers where not confirmed and not unsubscribed) as pending,
      (select count(*)::int from messages where not "isRead") as "newMessages",
      (select coalesce(sum(views), 0)::int from posts) as views,
      (select bool_or("mustChangePassword") from admin_users) as "mustChangePassword"`))!;
    const [messages, recentSubscribers, topPosts, joins, s] = await Promise.all([
      sql(`select id, subject, intent, name, "isRead", "createdAt" from messages order by "createdAt" desc limit 5`),
      sql(`select id, email, confirmed, "createdAt" from subscribers order by "createdAt" desc limit 6`),
      sql(`select id, title, views from posts where "isPublished" order by views desc limit 5`),
      sql<Row>(`select to_char("createdAt" at time zone 'UTC', 'YYYY-MM-DD') as day, count(*)::int as n from subscribers
        where "createdAt" >= (now() at time zone 'UTC')::date - 29 group by 1`),
      getSettings(),
    ]);
    const today = new Date(); today.setUTCHours(0, 0, 0, 0);
    const growth = Array.from({ length: 30 }, (_, i) => {
      const d = new Date(today.getTime() - (29 - i) * 864e5);
      const day = d.toISOString().slice(0, 10);
      return { day: d.toISOString(), count: Number(joins.find((j) => j.day === day)?.n ?? 0) };
    });
    return { ...counts, mustChangePassword: !!counts.mustChangePassword, messages, recentSubscribers, topPosts, growth, smtpMissing: !emailProvider(s), emailService: emailServiceName(s) };
  }],

  // ── Visitors ──
  ["GET", "/api/admin/visits", { auth: true }, async ({ query }) => {
    const days = Number(query.get("days"));
    const s = await getSettings();
    return { ...(await visitReport([7, 30, 90].includes(days) ? days : 30)), siteUrl: baseUrl(s.siteUrl), verified: !!s.googleVerification, gaOn: !!s.gaId };
  }],

  // ── Schema: tells the admin app how to list and edit every content type ──
  ["GET", "/api/admin/schema", { auth: true }, async () => ENTITIES.map((e) => ({
    key: e.key, title: e.title, singular: e.singular, icon: e.icon, section: e.section,
    canCreate: e.canCreate !== false, canDelete: e.canDelete !== false, hint: e.hint ?? null,
    fields: e.fields.map((fd) => ({
      name: fd.name, label: fd.label, required: !!fd.required, isNullable: !!fd.nullable || fd.default === null,
      kind: fd.kind ?? "Auto",
      type: fd.type === "int" ? "number" : fd.type === "text" ? "string" : fd.type,
      enumValues: fd.enumValues ?? null, lookup: fd.lookup ?? null, list: !!fd.list, readOnly: !!fd.readOnly,
      group: fd.group ?? "Details", help: fd.help ?? null,
    })),
  }))],

  // ── List ──
  ["GET", "/api/admin/content/:entity", { auth: true }, async ({ params, query }) => {
    const e = findEntity(params.entity);
    if (!e) throw notFound();
    let all = await loadAll(e);
    const text = query.get("q")?.trim().toLowerCase();
    if (text) all = all.filter((r) => e.fields.some((fd) => (fd.type === "string" || fd.type === "text") && String(r[fd.name] ?? "").toLowerCase().includes(text)));
    const size = 30;
    const pages = Math.max(1, Math.ceil(all.length / size));
    const page = Math.min(Math.max(Number(query.get("page")) || 1, 1), pages);
    const lk = await lookups(e);
    const cols = e.fields.filter((fd) => fd.list);
    const items = all.slice((page - 1) * size, page * size).map((r) => ({
      id: r.id,
      cells: Object.fromEntries(cols.map((c) => [c.name, display(r[c.name], c, c.lookup ? lk.get(c.lookup) : undefined)])),
    }));
    return { items, total: all.length, page, pages };
  }],

  // ── One item (id 0 = a new item with default values) ──
  ["GET", "/api/admin/content/:entity/:id", { auth: true }, async ({ params }) => {
    const e = findEntity(params.entity);
    const id = Number(params.id);
    if (!e || !Number.isInteger(id)) throw notFound();
    let row: Row;
    if (id === 0) {
      if (e.canCreate === false) throw notFound();
      row = defaults(e);
    } else {
      const found = await one<Row>(`select * from ${e.table} where id = $1`, [id]);
      if (!found) throw notFound();
      row = found;
      if (e.key === "messages" && !row.isRead) await sql(`update messages set "isRead" = true where id = $1`, [id]);
    }
    const lk = await lookups(e);
    return {
      values: values(e, row),
      label: id === 0 ? null : await label(e, row),
      secrets: Object.fromEntries(e.fields.filter((fd) => fd.kind === "Password").map((fd) => [fd.name, !!row[fd.name]])),
      lookups: Object.fromEntries(e.fields.filter((fd) => fd.lookup).map((fd) => [fd.name, [...(lk.get(fd.lookup!) ?? new Map())].map(([k, v]) => ({ id: k, label: v }))])),
      publicUrl: id === 0 ? null : await publicUrl(e, row),
      audience: e.key === "issues" ? Number((await one<Row>(`select count(*)::int as n from subscribers where confirmed and not unsubscribed`))!.n) : null,
    };
  }],

  ["POST", "/api/admin/content/:entity", { auth: true }, async ({ req, params, json }) => save(params.entity, null, await json(), req)],
  ["PUT", "/api/admin/content/:entity/:id", { auth: true }, async ({ req, params, json }) => {
    const id = Number(params.id);
    if (!Number.isInteger(id) || id <= 0) throw notFound();
    return save(params.entity, id, await json(), req);
  }],

  ["DELETE", "/api/admin/content/:entity/:id", { auth: true }, async ({ params }) => {
    const e = findEntity(params.entity);
    if (!e || e.canDelete === false) throw notFound();
    const row = await one<Row>(`select * from ${e.table} where id = $1`, [Number(params.id)]);
    if (!row) throw notFound();
    const l = await label(e, row);
    await sql(`delete from ${e.table} where id = $1`, [row.id]);
    invalidateCache();
    return { message: `Deleted ${l}.` };
  }],

  // ── Send a test email to the signed-in admin ──
  ["POST", "/api/admin/email/test", { auth: true }, async ({ req, session }) => {
    const s = await getSettings();
    if (!emailProvider(s)) return { ok: false, message: "Email isn't set up yet. Add a Resend API key or SMTP details in Settings → Email first." };
    const r = await sendEmail(s, session!.email, testEmail(s, baseUrl(s.siteUrl, req), emailServiceName(s)));
    return r.ok ? { ok: true, message: `Test email sent through ${emailServiceName(s)} to ${session!.email}. Check your inbox (and spam).` } : { ok: false, message: `${emailServiceName(s)} did not send the email: ${r.error}` };
  }],

  // ── Email a newsletter issue (test = only to the signed-in admin) ──
  ["POST", "/api/admin/issues/:id/send", { auth: true }, async ({ req, params, query, session }) => {
    const issue = await one<Row>(`select * from issues where id = $1`, [Number(params.id)]);
    if (!issue) throw notFound();
    const s = await getSettings();
    const root = baseUrl(s.siteUrl, req);
    const isTest = query.get("test") === "true";
    const audience: Row[] = isTest ? [{ email: session!.email, token: "test" }] : await subscriberList();
    const result = await emailIssue(s, root, issue, audience);
    const m = result != null;
    const sent = result ?? 0;
    if (!isTest) await sql(`update issues set "sentAt" = now(), "sentCount" = $1 where id = $2`, [sent, issue.id]);
    const message = sent === audience.length
      ? (isTest ? `Test email sent to ${session!.email}.` : `Issue emailed to ${sent} subscribers.`)
      : !m ? "Email isn't set up yet, so nothing was sent. Add a Resend API key or SMTP details in Settings → Email." : `Sent ${sent} of ${audience.length}. Check the email settings and the function log for the rest.`;
    return { sent, total: audience.length, message };
  }],

  // ── Media library ──
  ["GET", "/api/admin/media", { auth: true }, async () =>
    (await sql<Row>(`select * from media order by "createdAt" desc`)).map((m) => ({
      url: `/uploads/${m.key}`, name: m.name, size: m.size, modified: iso(m.createdAt), isImage: isImage(m.key),
    }))],

  ["POST", "/api/admin/media", { auth: true }, async ({ req }) => {
    if (onLiveData()) throw badRequest({ error: FILES_ONLINE });
    let form: FormData;
    try { form = await req.formData(); } catch { throw badRequest({ error: `Upload failed. Files must be smaller than ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.` }); }
    const urls: string[] = [];
    const skipped: string[] = [];
    for (const f of form.getAll("files")) {
      if (!(f instanceof File) || f.size === 0) continue;
      try {
        const key = await saveUpload(f);
        await sql(`insert into media (key, name, size, "contentType") values ($1, $2, $3, $4)`, [key, key.split("/").pop(), f.size, f.type || "application/octet-stream"]);
        urls.push(`/uploads/${key}`);
      } catch (err) { console.warn(`[media] ${f.name} was not saved:`, (err as Error).message); skipped.push(f.name); }
    }
    return { urls, skipped };
  }],

  ["DELETE", "/api/admin/media", { auth: true }, async ({ query }) => {
    if (onLiveData()) throw badRequest({ error: FILES_ONLINE });
    const url = query.get("url") ?? "";
    if (!url.startsWith("/uploads/")) throw badRequest({ error: "Not an uploaded file." });
    const key = url.slice("/uploads/".length);
    await deleteUpload(key);
    await sql(`delete from media where key = $1`, [key]);
    return { message: "File deleted." };
  }],

  // ── Subscriber export ──
  ["GET", "/api/admin/subscribers.csv", { auth: true }, async () => {
    const rows = await sql<Row>(`select * from subscribers order by "createdAt"`);
    const body = ["email,name,confirmed,unsubscribed,source,joined",
      ...rows.map((s) => [csvCell(s.email), csvCell(s.name), s.confirmed, s.unsubscribed, csvCell(s.source), iso(s.createdAt)].join(","))].join("\n");
    const day = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    return new Response(body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="subscribers-${day}.csv"` } });
  }],
];

