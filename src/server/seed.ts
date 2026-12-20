import "server-only";
import { randomBytes } from "node:crypto";
import { ENTITIES } from "./registry";
import { hashPassword } from "./auth";
import data from "./seed-data.json";

type Run = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

/** The order rows must be inserted in, so that every foreign key already exists. */
const ORDER: [keyof typeof data, string][] = [
  ["settings", "settings"], ["categories", "categories"], ["courses", "courses"], ["modules", "modules"], ["lessons", "lessons"],
  ["posts", "posts"], ["issues", "issues"], ["sponsorPackages", "sponsor-packages"], ["tools", "tools"],
  ["testimonials", "testimonials"], ["faqs", "faqs"], ["navLinks", "nav-links"],
  ["projects", "projects"], ["interviewQuestions", "interview-questions"], ["freebies", "freebies"],
];

/** Settings text added in later versions, filled in on upgrade when still empty. */
const NEW_SETTINGS_TEXT = ["whyFreeText", "startHere", "interviewIntro", "projectsIntro", "newsletterFormat"];

/** First-run data: an admin account and the starter content, which can all be edited or deleted in the admin panel. */
export async function seed(run: Run, previousVersion = 0) {
  const admins = await run(`select count(*)::int as n from admin_users`);
  if (Number(admins[0].n) === 0) {
    const email = (process.env.ADMIN_EMAIL || "admin@codewithkapil.local").trim().toLowerCase();
    let password = process.env.ADMIN_PASSWORD;
    if (!password) {
      password = randomBytes(12).toString("base64url");
      console.warn(`[setup] Created admin ${email} with a one-time password: ${password}  (change it after signing in)`);
    }
    await run(`insert into admin_users (email, "passwordHash", "mustChangePassword") values ($1, $2, true) on conflict (email) do nothing`, [email, hashPassword(password)]);
  }

  const settings = await run(`select count(*)::int as n from settings`);
  // Settings without a saved version means the very first setup was cut off (serverless functions have a time limit).
  // In that case carry on below: rows that are already there are skipped.
  if (Number(settings[0].n) > 0 && previousVersion > 0) {
    if (previousVersion > 0 && previousVersion < 2) await upgradeTo2(run);
    if (previousVersion > 0 && previousVersion < 3) await upgradeTo3(run);
    if (previousVersion > 0 && previousVersion < 4) await upgradeTo4(run);
    if (previousVersion > 0 && previousVersion < 5) await upgradeTo5(run);
    if (previousVersion > 0 && previousVersion < 6) await upgradeTo6(run);
    if (previousVersion > 0 && previousVersion < 7) await upgradeTo7(run);
    if (previousVersion < 8) await upgradeTo8(run);
    return;
  }

  for (const [dataKey, entityKey] of ORDER) await insertRows(run, dataKey, entityKey);
  await insertLinkedInPosts(run);
}

/** Version 2: projects, interview questions, the tools added to the toolkit, and new settings text. */
async function upgradeTo2(run: Run) {
  for (const key of ["projects", "interviewQuestions"] as const) {
    const e = ENTITIES.find((x) => x.key === (key === "projects" ? "projects" : "interview-questions"))!;
    const n = await run(`select count(*)::int as n from ${e.table}`);
    if (Number(n[0].n) === 0) await insertRows(run, key, e.key);
  }
  const names = new Set((await run(`select lower(name) as name from tools`)).map((r) => String(r.name)));
  const missing = data.tools.filter((t) => !names.has(t.name.toLowerCase()));
  if (missing.length) await insertRows(run, "tools", "tools", missing.map((t) => ({ ...t, id: undefined })));
  const s = data.settings[0] as Record<string, unknown>;
  for (const k of NEW_SETTINGS_TEXT) await run(`update settings set "${k}" = $1 where coalesce("${k}", '') = ''`, [s[k]]);
}

/** Version 3: free downloads, and each starter course linked to its topic. */
async function upgradeTo3(run: Run) {
  const n = await run(`select count(*)::int as n from freebies`);
  if (Number(n[0].n) === 0) await insertRows(run, "freebies", "freebies");
  for (const c of data.courses as { slug: string; categoryId?: number }[]) {
    if (c.categoryId) await run(`update courses set "categoryId" = $1 where slug = $2 and "categoryId" is null and exists (select 1 from categories where id = $1)`, [c.categoryId, c.slug]);
  }
}

/** Version 4: the LinkedIn posts as articles, the Career & Leadership topic and the 100-question interview PDF. */
async function upgradeTo4(run: Run) {
  const cat = (data.categories as { id: number; slug: string }[]).find((c) => c.slug === "career-leadership")!;
  const hasCat = await run(`select id from categories where slug = $1`, [cat.slug]);
  if (!hasCat.length) await insertRows(run, "categories", "categories", [{ ...cat, id: undefined }]);
  const free = (data.freebies as { slug: string }[]).filter((f) => f.slug === "dotnet-100-interview-questions");
  if (!(await run(`select id from freebies where slug = $1`, [free[0].slug])).length) await insertRows(run, "freebies", "freebies", free.map((f) => ({ ...f, id: undefined })));
  await insertLinkedInPosts(run);
}

/** Version 5: Kapil's social links and Topmate booking link, filled in where still empty. */
async function upgradeTo5(run: Run) {
  for (const [k, v] of Object.entries(data.socialLinks as Record<string, string>)) {
    await run(`update settings set "${k}" = $1 where coalesce("${k}", '') = ''`, [v]);
  }
}

/** Version 6: Kapil's own 100-question guide replaces the generated PDF and the short cheat sheet. */
async function upgradeTo6(run: Run) {
  const f = data.freebieUpdate as Record<string, unknown>;
  const keys = ["title", "summary", "includes", "coverImage", "fileUrl", "buttonText"];
  await run(`update freebies set ${keys.map((k, i) => `"${k}" = $${i + 2}`).join(", ")}, "isActive" = true, "isFeatured" = true where slug = $1`, [f.slug, ...keys.map((k) => f[k])]);
  await run(`update freebies set "isActive" = false, "isFeatured" = false where slug = 'dotnet-interview-cheat-sheet' and "fileUrl" = '/downloads/dotnet-interview-cheat-sheet.pdf'`);

  // The Web API course restarts with one real lesson (the basics); later lessons stay as unpublished drafts, one released a week
  const c = data.courseUpdate as Record<string, string | number | boolean>;
  const course = (await run(`select id from courses where slug = $1`, [c.course]))[0];
  if (!course) return;
  const first = (await run(`select l.id from lessons l join modules m on m.id = l."moduleId" where m."courseId" = $1 and l.slug = $2`, [course.id, c.oldSlug]))[0];
  if (first) {
    await run(`update lessons set title = $1, slug = $2, summary = $3, content = $4, "durationMinutes" = $5, "isPublished" = true where id = $6`,
      [c.title, c.slug, c.summary, c.content, c.durationMinutes, first.id]);
    await run(`update lessons set "isPublished" = false where id <> $1 and "moduleId" in (select id from modules where "courseId" = $2)`, [first.id, course.id]);
  }
  await run(`update courses set description = $1 where id = $2`, [c.description, course.id]);
}

/** Version 7: lesson 1 gets a short video and a quick check, unless Kapil already added his own. */
async function upgradeTo7(run: Run) {
  const x = data.lessonExtras;
  await run(`update lessons set "videoUrl" = coalesce(nullif("videoUrl", ''), $2), quiz = coalesce(nullif(quiz, ''), $3) where slug = $1`, [x.slug, x.videoUrl, x.quiz]);

  // Lesson 1 now covers the first endpoints and promises project structure next, so the untouched drafts follow that order
  const inCourse = `"isPublished" = false and "moduleId" in (select m.id from modules m join courses c on c.id = m."courseId" where c.slug = 'aspnet-core-web-api-zero-to-production')`;
  const moved = await run(`update lessons set title = 'Minimal APIs vs controllers', slug = 'minimal-apis-vs-controllers', summary = 'When to pick each style, with the same endpoint written both ways.', "sortOrder" = 3
    where slug = 'first-minimal-api' and title = 'Your first Minimal API' and ${inCourse} returning id`);
  if (moved.length) await run(`update lessons set "sortOrder" = 2 where slug = 'project-structure' and ${inCourse}`);
}

/** Version 8: repairs a first setup that stopped before its last steps, and shorter search titles for long headlines. */
async function upgradeTo8(run: Run) {
  // Downloads and LinkedIn articles are added last. If every one of them is missing, the setup never got that far.
  const slugs = (data.linkedinPosts as { slug: string }[]).map((p) => p.slug);
  const free = await run(`select count(*)::int as n from freebies`);
  const posts = await run(`select count(*)::int as n from posts where slug in (${slugs.map((_, i) => `$${i + 1}`).join(", ")})`, slugs);
  if (Number(free[0].n) === 0 && Number(posts[0].n) === 0) {
    await insertRows(run, "freebies", "freebies");
    await insertLinkedInPosts(run);
  }
  for (const p of [...data.posts, ...data.linkedinPosts] as { slug: string; title: string; seoTitle?: string | null }[]) {
    if (p.seoTitle) await run(`update posts set "seoTitle" = $1 where slug = $2 and title = $3 and coalesce("seoTitle", '') = ''`, [p.seoTitle, p.slug, p.title]);
  }
}

/** Adds the articles written from LinkedIn posts, skipping any slug that already exists. */
async function insertLinkedInPosts(run: Run) {
  const catId = new Map((await run(`select id, slug from categories`)).map((r) => [String(r.slug), Number(r.id)]));
  const seedSlug = new Map((data.categories as { id: number; slug: string }[]).map((c) => [c.id, c.slug]));
  const have = new Set((await run(`select slug from posts`)).map((r) => String(r.slug)));
  const rows = (data.linkedinPosts as Record<string, unknown>[])
    .filter((p) => !have.has(String(p.slug)))
    .map((p) => ({ ...p, id: undefined, categoryId: catId.get(seedSlug.get(Number(p.categoryId)) ?? "") ?? null }));
  if (rows.length) await insertRows(run, "linkedinPosts", "posts", rows);
}

async function insertRows(run: Run, dataKey: keyof typeof data, entityKey: string, override?: Record<string, unknown>[]) {
  {
    const e = ENTITIES.find((x) => x.key === entityKey)!;
    const rows = override ?? (data[dataKey] as Record<string, unknown>[]);
    await Promise.all(rows.map(async (row) => {
      const values: Record<string, unknown> = row.id === undefined ? {} : { id: row.id };
      for (const fd of e.fields) {
        if (!(fd.name in row)) continue;
        let v = row[fd.name];
        if (fd.type === "bool") v = v === true || v === 1;
        else if (fd.type === "datetime") v = v ? new Date(String(v)) : null;
        else if (v === null && !fd.nullable && fd.default !== null) v = typeof fd.default === "function" ? fd.default() : fd.default;
        values[fd.name] = v;
      }
      if (entityKey === "settings") { values.smtpSsl = false; values.siteUrl = ""; }
      const keys = Object.keys(values);
      await run(
        `insert into ${e.table} (${keys.map((k) => `"${k}"`).join(", ")}) values (${keys.map((_, i) => `$${i + 1}`).join(", ")}) on conflict do nothing`,
        keys.map((k) => values[k]),
      );
    }));
    // keep the id counter ahead of the ids we inserted
    await run(`select setval(pg_get_serial_sequence('${e.table}', 'id'), (select coalesce(max(id), 0) + 1 from ${e.table}), false)`);
  }
}
