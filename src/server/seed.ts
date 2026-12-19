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
];

/** First-run data: an admin account and the starter content, which can all be edited or deleted in the admin panel. */
export async function seed(run: Run) {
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
  if (Number(settings[0].n) > 0) return;

  for (const [dataKey, entityKey] of ORDER) {
    const e = ENTITIES.find((x) => x.key === entityKey)!;
    const rows = data[dataKey] as Record<string, unknown>[];
    for (const row of rows) {
      const values: Record<string, unknown> = { id: row.id };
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
        `insert into ${e.table} (${keys.map((k) => `"${k}"`).join(", ")}) values (${keys.map((_, i) => `$${i + 1}`).join(", ")}) on conflict (id) do nothing`,
        keys.map((k) => values[k]),
      );
    }
    // keep the id counter ahead of the ids we inserted
    await run(`select setval(pg_get_serial_sequence('${e.table}', 'id'), (select coalesce(max(id), 0) + 1 from ${e.table}), false)`);
  }
}
