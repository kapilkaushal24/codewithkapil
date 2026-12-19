import "server-only";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { cache } from "react";
import { callGet } from "@/server/router";
import { HttpError } from "@/server/util";
import type { SitePayload } from "./types";

/**
 * Reads a GET endpoint of the site's API from a Server Component, in-process (no extra HTTP hop).
 * The admin cookie is passed along so a signed-in admin can preview drafts.
 * One call per path per request, so a page and its metadata share the result.
 */
export const api = cache(async <T,>(path: string): Promise<T> => {
  const jar = await cookies();
  try {
    return await callGet<T>(path, jar.get("cwk.admin")?.value);
  } catch (err) {
    if (err instanceof HttpError && err.status === 404) notFound();
    throw err;
  }
}) as <T>(path: string) => Promise<T>;

/** Settings, menus and counters: shared by the layout and pages, fetched once per request. */
export const getSite = () => api<SitePayload>("/api/site");
