import "server-only";
import { sql } from "./db";
import { readSession, SESSION_COOKIE, sessionSecret, type Session } from "./auth";
import { HttpError } from "./util";
import { publicRoutes } from "./routes/public";
import { formRoutes } from "./routes/forms";
import { adminRoutes } from "./routes/admin";

/** The Node.js API behind /api/*. One small router, so the whole API runs as a single serverless function on Netlify. */

export interface Ctx {
  req: Request;
  params: Record<string, string>;
  query: URLSearchParams;
  session: Session | null;
  ip: string;
  json: <T = Record<string, unknown>>() => Promise<T>;
}

export interface RouteOptions {
  /** Requires a signed-in admin. */
  auth?: boolean;
  /** Counts against the per-visitor form limit (6 a minute). */
  limit?: boolean;
}

export type Route = [method: string, pattern: string, options: RouteOptions, handler: (ctx: Ctx) => Promise<unknown>];

const ROUTES: Route[] = [...publicRoutes, ...formRoutes, ...adminRoutes];

function match(method: string, path: string) {
  const parts = path.replace(/\/+$/, "").split("/");
  for (const route of ROUTES) {
    if (route[0] !== method) continue;
    const pattern = route[1].split("/");
    if (pattern.length !== parts.length) continue;
    const params: Record<string, string> = {};
    let ok = true;
    for (let i = 0; i < pattern.length; i++) {
      if (pattern[i].startsWith(":")) params[pattern[i].slice(1)] = decodeURIComponent(parts[i]);
      else if (pattern[i] !== parts[i]) { ok = false; break; }
    }
    if (ok) return { route, params };
  }
  return null;
}

/** The visitor's address. On Netlify, x-nf-client-connection-ip is set by Netlify itself and cannot be faked by the visitor. */
function clientIp(headers: Headers) {
  return headers.get("x-nf-client-connection-ip") ?? headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "local";
}

function cookie(headers: Headers, name: string) {
  for (const part of (headers.get("cookie") ?? "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

async function rateLimit(ip: string) {
  const rows = await sql<{ count: number }>(
    `insert into rate_limits (key, "windowStart", count) values ($1, now(), 1)
     on conflict (key) do update set
       count = case when rate_limits."windowStart" < now() - interval '1 minute' then 1 else rate_limits.count + 1 end,
       "windowStart" = case when rate_limits."windowStart" < now() - interval '1 minute' then now() else rate_limits."windowStart" end
     returning count`,
    [`forms:${ip}`],
  );
  if (Number(rows[0].count) > 6) throw new HttpError(429, { error: "Too many requests. Please wait a minute and try again." });
}

async function run(req: Request, path: string, method: string, session: Session | null) {
  const found = match(method, path);
  if (!found) throw new HttpError(404, { error: "Not found." });
  const [, , options, handler] = found.route;
  if (options.auth && !session) throw new HttpError(401, { error: "Please sign in." });
  const ip = clientIp(req.headers);
  if (options.limit) await rateLimit(ip);
  const ctx: Ctx = {
    req, params: found.params, query: new URL(req.url).searchParams, session, ip,
    json: async <T,>() => {
      try { return (await req.json()) as T; } catch { throw new HttpError(400, { error: "Send a JSON body." }); }
    },
  };
  return handler(ctx);
}

/** Handles an HTTP request to /api/*. */
export async function handle(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const method = req.method.toUpperCase();
  try {
    // Cross-site form posts can't add custom headers, so this blocks CSRF on every admin write.
    if (method !== "GET" && (url.pathname.startsWith("/api/admin") || url.pathname.startsWith("/api/auth")) && req.headers.get("x-requested-with") !== "cwk")
      throw new HttpError(400, { error: "Missing request header." });
    const session = readSession(cookie(req.headers, SESSION_COOKIE), await sessionSecret());
    const result = await run(req, url.pathname, method, session);
    if (result instanceof Response) return result;
    return Response.json(result ?? { ok: true }, { headers: { "cache-control": "no-store" } });
  } catch (err) {
    if (err instanceof HttpError) return Response.json(err.body ?? { error: err.message }, { status: err.status });
    console.error(`[api] ${method} ${url.pathname} failed:`, err);
    return Response.json({ error: "Something went wrong on the server." }, { status: 500 });
  }
}

/** Calls a GET route in-process from a server component, with the visitor's admin session (for draft previews). */
export async function callGet<T>(path: string, cookieValue: string | undefined): Promise<T> {
  const url = new URL(path, "http://internal");
  const session = readSession(cookieValue, await sessionSecret());
  const result = await run(new Request(url), url.pathname, "GET", session);
  return JSON.parse(JSON.stringify(result)) as T;
}
