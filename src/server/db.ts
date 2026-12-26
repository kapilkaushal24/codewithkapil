import "server-only";
import { randomBytes } from "node:crypto";
import { ENTITIES, SYSTEM_TABLES, type EntityDef, type FieldDef } from "./registry";

/**
 * Postgres access.
 * - Production (Netlify): set DATABASE_URL (or NETLIFY_DATABASE_URL) to a Neon / any Postgres connection string.
 * - Local development without DATABASE_URL: an embedded Postgres (PGlite) stored in .data/pglite.
 * Tables are created and starter content is added automatically on the first request.
 */

type Row = Record<string, unknown>;
interface Client { query(text: string, params?: unknown[]): Promise<Row[]> }

const SCHEMA_VERSION = 10;

const g = globalThis as unknown as { __cwkDb?: Promise<Client>; __cwkReady?: Promise<string>; __cwkShared?: boolean };

/** True when this is a computer running the site in development on the live database. */
export const onLiveData = () => g.__cwkShared ?? (!g.__cwkDb && sharedSetup());
const sharedSetup = () => process.env.NODE_ENV === "development" && !!(process.env.DATABASE_URL || process.env.NETLIFY_DATABASE_URL);

async function connect(): Promise<Client> {
  const url = process.env.DATABASE_URL || process.env.NETLIFY_DATABASE_URL;
  if (url) {
    g.__cwkShared = sharedSetup();
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(url);
    return { query: (text, params = []) => sql.query(text, params) as Promise<Row[]> };
  }
  if (process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    throw new Error("DATABASE_URL is not set. Add your Neon connection string in Netlify → Site configuration → Environment variables.");
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { mkdirSync } = await import("node:fs");
  mkdirSync(".data", { recursive: true });
  const db = await PGlite.create(".data/pglite");
  return { query: async (text, params = []) => (await db.query<Row>(text, params)).rows };
}

/** Runs one SQL statement and returns its rows. Use $1, $2… placeholders. */
export async function sql<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  await ready();
  return (await raw(text, params)) as T[];
}

export async function one<T = Row>(text: string, params: unknown[] = []): Promise<T | null> {
  return (await sql<T>(text, params))[0] ?? null;
}

async function raw(text: string, params: unknown[] = []) {
  g.__cwkDb ??= connect();
  return (await g.__cwkDb).query(text, params);
}

/** Quotes a column name (camelCase names need quotes in Postgres). */
export const q = (name: string) => `"${name.replace(/"/g, "")}"`;

function columnType(fd: FieldDef) {
  const t = { string: "text", text: "text", int: "integer", bool: "boolean", datetime: "timestamptz", enum: "text" }[fd.type];
  const notNull = fd.nullable || fd.default === null ? "" : " not null";
  let def = "";
  if (typeof fd.default === "function") def = " default now()";
  else if (typeof fd.default === "string") def = ` default '${fd.default.replace(/'/g, "''")}'`;
  else if (typeof fd.default === "number" || typeof fd.default === "boolean") def = ` default ${fd.default}`;
  return `${t}${notNull}${def}`;
}

function createTable(e: EntityDef) {
  const cols = [`id serial primary key`, ...e.fields.map((fd) => `${q(fd.name)} ${columnType(fd)}`), ...(e.extraColumns ?? [])];
  return `create table if not exists ${e.table} (${cols.join(", ")})`;
}

const FOREIGN_KEYS = [
  `alter table posts add constraint posts_category foreign key ("categoryId") references categories(id) on delete set null`,
  `alter table modules add constraint modules_course foreign key ("courseId") references courses(id) on delete cascade`,
  `alter table lessons add constraint lessons_module foreign key ("moduleId") references modules(id) on delete cascade`,
  `alter table testimonials add constraint testimonials_course foreign key ("courseId") references courses(id) on delete set null`,
  `alter table faqs add constraint faqs_course foreign key ("courseId") references courses(id) on delete set null`,
  `alter table courses add constraint courses_category foreign key ("categoryId") references categories(id) on delete set null`,
];

/** Creates the tables and starter content once. Returns the secret used to sign admin sessions. */
export function ready(): Promise<string> {
  g.__cwkReady ??= setup().catch((err) => { g.__cwkReady = undefined; throw err; });
  return g.__cwkReady;
}

async function setup(): Promise<string> {
  let previous = 0;
  try {
    const rows = await raw(`select version, secret from app_meta order by secret limit 1`);
    if (rows[0] && Number(rows[0].version) >= SCHEMA_VERSION) return String(rows[0].secret);
    previous = Number(rows[0]?.version ?? 0);
  } catch { /* first run: the table does not exist yet */ }

  await raw(`create table if not exists app_meta (version integer not null, secret text not null)`);
  for (const e of ENTITIES) await raw(createTable(e));
  for (const s of SYSTEM_TABLES) await raw(s);
  for (const e of ENTITIES) for (const ix of e.indexes ?? []) await raw(ix);
  // fields added to the registry after a table was created become new columns
  const columns = await raw(`select table_name, column_name from information_schema.columns where table_schema = current_schema()`);
  const have = new Set(columns.map((c) => `${c.table_name}.${c.column_name}`));
  for (const e of ENTITIES) {
    for (const fd of e.fields) if (!have.has(`${e.table}.${fd.name}`)) await raw(`alter table ${e.table} add column ${q(fd.name)} ${columnType(fd)}`);
  }
  for (const fk of FOREIGN_KEYS) {
    try { await raw(fk); } catch { /* constraint already exists */ }
  }

  const { seed } = await import("./seed");
  await seed(raw, previous);

  const existing = await raw(`select secret from app_meta order by secret limit 1`);
  if (existing[0]) {
    await raw(`update app_meta set version = $1`, [SCHEMA_VERSION]);
    return String(existing[0].secret);
  }
  const secret = randomBytes(32).toString("base64url");
  await raw(`insert into app_meta (version, secret) values ($1, $2)`, [SCHEMA_VERSION, secret]);
  // two servers can finish the first setup at the same moment, so always agree on the same row
  return String((await raw(`select secret from app_meta order by secret limit 1`))[0].secret);
}

/** Inserts a row from a plain object; returns the new id. */
export async function insert(table: string, values: Row, run = sql): Promise<number> {
  const keys = Object.keys(values);
  const rows = await run(
    `insert into ${table} (${keys.map(q).join(", ")}) values (${keys.map((_, i) => `$${i + 1}`).join(", ")}) returning id`,
    keys.map((k) => values[k]),
  );
  return Number((rows[0] as Row).id);
}

export async function update(table: string, id: number, values: Row) {
  const keys = Object.keys(values);
  if (!keys.length) return;
  await sql(`update ${table} set ${keys.map((k, i) => `${q(k)} = $${i + 1}`).join(", ")} where id = $${keys.length + 1}`, [...keys.map((k) => values[k]), id]);
}

export function isUniqueViolation(err: unknown) {
  return typeof err === "object" && err !== null && "code" in err && (err as { code: string }).code === "23505";
}
export function isForeignKeyViolation(err: unknown) {
  return typeof err === "object" && err !== null && "code" in err && (err as { code: string }).code === "23503";
}
