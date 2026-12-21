import "server-only";
import type { Metadata } from "next";
import { getSite } from "./api";
import { img } from "./img";
import type { Settings } from "./types";

/** The site's public address for absolute links: Settings → Public site URL, then Netlify's URL, then localhost. */
export function siteBase(siteUrl: string | null | undefined): URL {
  for (const candidate of [siteUrl, process.env.URL, process.env.DEPLOY_PRIME_URL]) {
    const v = candidate?.trim();
    if (!v) continue;
    try {
      return new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`); // "codewithkapil.com" works too
    } catch { /* not a valid address: try the next one */ }
  }
  return new URL("http://localhost:3000");
}

/** An absolute address on this site; full URLs are returned unchanged. */
export const absolute = (s: Settings, path: string) => new URL(path, siteBase(s.siteUrl)).toString();

/** The size LinkedIn, X and WhatsApp show: 1200 × 630. */
export const shareImage = (src: string) => img(src, 1200, { height: 630, format: "jpg" });

const TITLE_MAX = 60;
const DESCRIPTION = { min: 100, max: 160 };

/** Search engines cut descriptions at about 160 characters, so end on a whole sentence or word before that. */
function describe(text: string, more: string) {
  const clean = (v: string) => v.replace(/\s+/g, " ").trim();
  let t = clean(text);
  if (t.length < DESCRIPTION.min && more) t = clean(`${t}${/[.!?]$/.test(t) || !t ? "" : "."} ${more}`);
  if (t.length <= DESCRIPTION.max) return t;
  const cut = t.slice(0, DESCRIPTION.max);
  const sentence = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf("? "), cut.lastIndexOf("! "));
  return sentence >= DESCRIPTION.min ? cut.slice(0, sentence + 1) : `${cut.slice(0, DESCRIPTION.max - 1).replace(/[\s,;:—–-]+\S*$/, "")}…`;
}

interface PageMeta {
  /** The page's own address without filters, e.g. "/blog/my-post". */
  path: string;
  title?: string;
  description?: string | null;
  /** Added when the description on its own is too short to be useful in search results. */
  more?: string;
  image?: string | null;
  /** False keeps the page out of search results; its links are still followed. */
  index?: boolean;
  article?: { published: string; modified?: string | null; tags?: string[] };
}

/** Title, description, canonical address and share card for one page. */
export async function pageMeta({ path, title, description, more, image, index = true, article }: PageMeta): Promise<Metadata> {
  const { settings: s } = await getSite();
  const full = title ? `${title} · ${s.siteName}` : `${s.siteName} — ${s.tagline}`;
  const text = describe(description || s.metaDescription, more ?? `From ${s.authorName} at ${s.siteName}.`);
  const picture = image || s.ogImage;
  const images = picture ? [{ url: shareImage(picture), alt: title ?? s.siteName }] : undefined;
  const common = { siteName: s.siteName, title: title ?? full, description: text, url: path, images };
  return {
    title: { absolute: title && full.length > TITLE_MAX ? title : full },
    description: text,
    alternates: { canonical: path, types: { "application/rss+xml": "/rss.xml" } },
    robots: index ? undefined : { index: false, follow: true },
    openGraph: article
      ? { ...common, type: "article", publishedTime: article.published, modifiedTime: article.modified ?? article.published, authors: [absolute(s, "/about")], tags: article.tags }
      : { ...common, type: "website" },
    twitter: { card: "summary_large_image", title: common.title, description: text, images: images?.map((i) => i.url) },
  };
}

// ── Structured data (schema.org): tells search engines who wrote a page and what it is ──

export function personLd(s: Settings) {
  return {
    "@type": "Person", "@id": absolute(s, "/about#person"), name: s.authorName, url: absolute(s, "/about"), jobTitle: s.authorTitle || undefined,
    description: s.authorShortBio || undefined, image: s.authorPhoto ? absolute(s, s.authorPhoto) : undefined,
    sameAs: [s.linkedInUrl, s.gitHubUrl, s.youTubeUrl, s.xUrl, s.instagramUrl].filter(Boolean),
  };
}

export function websiteLd(s: Settings) {
  return {
    "@type": "WebSite", "@id": absolute(s, "/#website"), name: s.siteName, url: absolute(s, "/"), description: s.metaDescription, inLanguage: "en",
    publisher: { "@id": absolute(s, "/about#person") },
  };
}

export function crumbsLd(s: Settings, trail: [name: string, path: string][]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [["Home", "/"] as [string, string], ...trail].map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: absolute(s, path) })),
  };
}

/** A page that lists other pages (the blog, a topic hub): its name and the pages it lists, in order. */
export function collectionLd(s: Settings, path: string, name: string, description: string | null | undefined, items: { title: string; path: string }[]) {
  return {
    "@type": "CollectionPage", "@id": absolute(s, path), url: absolute(s, path), name, description: description || undefined, inLanguage: "en",
    isPartOf: { "@id": absolute(s, "/#website") },
    mainEntity: {
      "@type": "ItemList", numberOfItems: items.length,
      itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.title, url: absolute(s, x.path) })),
    },
  };
}
