import "server-only";
import { unstable_cache } from "next/cache";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import { readSession, SESSION_COOKIE, sessionSecret } from "@/server/auth";
import { callGet } from "@/server/router";
import { invalidateCache, PUBLIC_TAG } from "@/server/site";
import { HttpError } from "@/server/util";
import type { SitePayload } from "./types";

/**
 * What visitors see, saved so a page doesn't wait for the database. Saving in the admin panel clears it (refreshPublic);
 * the time limit picks up everything else: scheduled articles, subscriber counts and edits made from another computer.
 */
const REFRESH_SECONDS = 300;
const publicGet = unstable_cache(async (path: string) => {
  invalidateCache(); // this server's one-minute memory of the settings may be older than the last save
  return callGet<unknown>(path, null);
}, ["public-get"], { tags: [PUBLIC_TAG], revalidate: REFRESH_SECONDS });

/** Searches and tag filters have endless variations, so only plain pages and page numbers are saved. */
const isCacheable = (path: string) => process.env.NODE_ENV === "production" && /^[^?]*(\?(page=\d{1,3})?)?$/.test(path);

const getSession = cache(async () => {
  const cookie = (await cookies()).get(SESSION_COOKIE)?.value;
  return cookie ? readSession(cookie, await sessionSecret()) : null;
});
export const isAdmin = async () => !!(await getSession());

/**
 * Reads a GET endpoint of the site's API from a Server Component, in-process (no extra HTTP hop).
 * A signed-in admin always gets fresh data, drafts included; everyone else gets the saved copy.
 * One call per path per request, so a page and its metadata share the result.
 */
export const api = cache(async <T,>(path: string): Promise<T> => {
  const session = await getSession();
  try {
    return (!session && isCacheable(path) ? await publicGet(path) : await callGet<T>(path, session)) as T;
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) notFound();
    throw err;
  }
}) as <T>(path: string) => Promise<T>;

/** Settings, menus and counters: shared by the layout and pages, fetched once per request. */
export const getSite = () => api<SitePayload>("/api/site");
