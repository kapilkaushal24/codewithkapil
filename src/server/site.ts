import "server-only";
import { revalidateTag } from "next/cache";
import { one, sql } from "./db";
import { pairs } from "./util";

/** The single settings row. Kept in memory for a minute; saving in the admin panel clears it. */
export type Settings = Record<string, unknown> & {
  siteName: string; siteUrl: string; accentColor: string; newsletterName: string; homeStats: string; sponsorMetrics: string;
  smtpHost: string | null; smtpPort: number; smtpUser: string | null; smtpPassword: string | null; smtpFrom: string | null; smtpSsl: boolean; resendApiKey: string | null;
  contactEmail: string | null; notifyOnContact: boolean; doubleOptIn: boolean; subscriberOffset: number;
  showSpotlight: boolean; homePostCount: number; postsPerPage: number; metaDescription: string;
};

const cache: { settings?: { at: number; value: Settings }; counts?: { at: number; value: Counts } } = {};
const TTL = 60_000;

export async function getSettings(): Promise<Settings> {
  if (cache.settings && Date.now() - cache.settings.at < TTL) return cache.settings.value;
  const value = (await one<Settings>(`select * from settings order by id limit 1`))!;
  cache.settings = { at: Date.now(), value };
  return value;
}

export interface Counts { posts: number; courses: number; lessons: number; subscribers: number }

export async function getCounts(): Promise<Counts> {
  if (cache.counts && Date.now() - cache.counts.at < TTL) return cache.counts.value;
  const s = await getSettings();
  const r = (await one<Record<string, number>>(`select
      (select count(*)::int from posts where "isPublished" and "publishedAt" <= now()) as posts,
      (select count(*)::int from courses where status = 'Active') as courses,
      (select count(*)::int from lessons where "isPublished") as lessons,
      (select count(*)::int from subscribers where confirmed and not unsubscribed) as subscribers`))!;
  const value = { posts: r.posts, courses: r.courses, lessons: r.lessons, subscribers: r.subscribers + (s.subscriberOffset || 0) };
  cache.counts = { at: Date.now(), value };
  return value;
}

export function invalidateCache() {
  cache.settings = undefined;
  cache.counts = undefined;
}

/** Marks everything saved for visitors (see src/lib/api.ts). */
export const PUBLIC_TAG = "public";

/** After a change in the admin panel: the next visitor gets the new content, not the saved copy. */
export function refreshPublic() {
  invalidateCache();
  revalidateTag(PUBLIC_TAG, { expire: 0 });
}

/** "value | label" lines with {posts}-style counters filled in; zero counters are dropped. */
export async function fillStats(template: string | null | undefined, hideZero = true) {
  const c = await getCounts();
  return pairs(template)
    .map((p) => ({
      value: p.value.replace("{posts}", String(c.posts)).replace("{courses}", String(c.courses))
        .replace("{lessons}", String(c.lessons)).replace("{subscribers}", c.subscribers.toLocaleString("en-US")),
      label: p.label,
    }))
    .filter((p) => !hideZero || p.value !== "0");
}

export async function navLinks() {
  return sql(`select * from nav_links order by "sortOrder"`);
}
