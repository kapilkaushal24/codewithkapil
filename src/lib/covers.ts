// House covers: 1600x1000 (16:10), the same shape as the card frames, so nothing is cropped.

const COURSE_COVERS = new Set([
  "aspnet-core-web-api-zero-to-production",
  "docker-kubernetes-for-dotnet",
  "ai-for-dotnet-developers",
  "azure-for-dotnet-developers",
]);

/** Pictures the first version of the site shipped with. The house covers replace them. */
const OLD_STARTERS = new Set(["/images/posts/dotnet1.png", "/images/posts/dockervsk8s.png"]);

/** A cover chosen in the admin wins. Without one, the course gets its house cover, or the general one. */
export function courseCover(slug: string, chosen: string | null | undefined): string {
  if (chosen && !OLD_STARTERS.has(chosen)) return chosen;
  return `/images/covers/${COURSE_COVERS.has(slug) ? slug : "course-default"}.jpg`;
}

/** Article pictures that came from LinkedIn posts. Each has a house cover with the same name in covers/posts. */
const OLD_POST_PICTURE = /^\/images\/posts\/(?:linkedin\/([a-z0-9-]+)\.jpg|(AOT|minimal-api|sse-clock|rate-limiting|dockervsk8s|kafka3|ai-workflow)\.png)$/;

/** Any other picture chosen in the admin is used as it is. */
export function postCover(chosen: string | null): string | null {
  const m = chosen ? OLD_POST_PICTURE.exec(chosen) : null;
  return m ? `/images/covers/posts/${m[1] ?? m[2]}.jpg` : chosen;
}

/** Guides whose thumbnail ships with the site, in covers/guides (1600x900, 16:9). */
const GUIDE_COVERS = new Set(["make-reels-with-claude", "match-resume-to-job-with-claude"]);

/** A thumbnail chosen in the admin wins. */
export function guideCover(slug: string, chosen: string | null | undefined): string | null {
  return chosen || (GUIDE_COVERS.has(slug) ? `/images/covers/guides/${slug}.jpg` : null);
}

export const NEWSLETTER_COVER = "/images/covers/newsletter.jpg";

/** "#12 — Some subject" → { number: "12", title: "Some subject" } */
export function splitIssue(subject: string): { number: string | null; title: string } {
  const m = /^#(\d+)\s*[—–:-]\s*(.+)$/.exec(subject);
  return m ? { number: m[1], title: m[2] } : { number: null, title: subject };
}
