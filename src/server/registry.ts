import "server-only";

/**
 * Every content type the admin panel can list and edit, and the database table behind it.
 * The tables are created from these definitions (see db.ts), so adding a field here adds the column too.
 */

export type FieldType = "string" | "text" | "int" | "bool" | "datetime" | "enum";
export type FieldKind = "Auto" | "TextArea" | "Markdown" | "Image" | "Color" | "Lookup" | "Password";

export interface FieldDef {
  name: string;
  label: string;
  type: FieldType;
  kind?: FieldKind;
  required?: boolean;
  /** NULL allowed in the database (and an empty input is saved as NULL). */
  nullable?: boolean;
  list?: boolean;
  readOnly?: boolean;
  group?: string;
  help?: string;
  lookup?: string;
  enumValues?: string[];
  email?: boolean;
  default?: string | number | boolean | null | (() => unknown);
}

export interface EntityDef {
  key: string;
  table: string;
  title: string;
  singular: string;
  icon: string;
  section: string;
  canCreate?: boolean;
  canDelete?: boolean;
  /** Shown only in the admin panel: false for the single settings row and other non-admin tables. */
  admin?: boolean;
  hint?: string;
  fields: FieldDef[];
  /** Columns that exist in the table but are never edited in the admin panel. */
  extraColumns?: string[];
  /** Table constraints and indexes, run after CREATE TABLE. */
  indexes?: string[];
  /** Default list order. */
  orderBy: string;
  /** Field that new slugs are made from. */
  slugFrom?: string;
}

export const COURSE_STATUS = ["Draft", "Active", "ComingSoon"];
export const FAQ_PAGES = ["General", "Newsletter", "Sponsor", "Courses", "About"];
export const NAV_LOCATIONS = ["Header", "Footer"];

const f = (name: string, label: string, type: FieldType, extra: Partial<FieldDef> = {}): FieldDef => ({ name, label, type, ...extra });
const str = (name: string, label: string, extra: Partial<FieldDef> = {}) => f(name, label, "string", { default: "", ...extra });
const opt = (name: string, label: string, extra: Partial<FieldDef> = {}) => f(name, label, "string", { nullable: true, default: null, ...extra });
const area = (name: string, label: string, extra: Partial<FieldDef> = {}) => f(name, label, "text", { kind: "TextArea", default: "", ...extra });
const md = (name: string, label: string, extra: Partial<FieldDef> = {}) => f(name, label, "text", { kind: "Markdown", default: "", ...extra });
const bool = (name: string, label: string, def = false, extra: Partial<FieldDef> = {}) => f(name, label, "bool", { default: def, ...extra });
const int = (name: string, label: string, def = 0, extra: Partial<FieldDef> = {}) => f(name, label, "int", { default: def, ...extra });
const img = (name: string, label: string, extra: Partial<FieldDef> = {}) => opt(name, label, { kind: "Image", ...extra });
const color = (name: string, label: string, def: string, extra: Partial<FieldDef> = {}) => str(name, label, { kind: "Color", default: def, ...extra });
const now = () => new Date();
const sort = int("sortOrder", "Sort order", 0, { list: true });

function grouped(group: string, fields: FieldDef[]) {
  return fields.map((x) => ({ ...x, group }));
}

export const ENTITIES: EntityDef[] = [
  {
    key: "posts", table: "posts", title: "Blog posts", singular: "post", icon: "✍️", section: "Content", orderBy: `"publishedAt" desc`, slugFrom: "title",
    fields: [
      ...grouped("Content", [
        str("title", "Title", { required: true, list: true }),
        str("slug", "Slug", { help: "Leave empty to generate from the title." }),
        area("excerpt", "Excerpt", { nullable: true, default: null }),
        md("content", "Content"),
        img("coverImage", "Cover image"),
      ]),
      ...grouped("Organise", [
        f("categoryId", "Category", "int", { kind: "Lookup", lookup: "categories", nullable: true, list: true, default: null }),
        opt("tags", "Tags", { help: "Comma separated." }),
        opt("series", "Series", { help: "Optional: groups posts into a series with previous/next links." }),
      ]),
      ...grouped("Publish", [
        bool("isPublished", "Published", false, { list: true }),
        bool("isFeatured", "Featured", false, { list: true }),
        bool("isPopular", "Popular (pinned in Popular)"),
        f("publishedAt", "Publish date", "datetime", { list: true, default: now }),
        f("updatedAt", "Last updated", "datetime", { nullable: true, default: null }),
        int("readMinutes", "Read minutes", 0, { help: "0 = calculate from the text." }),
      ]),
      ...grouped("SEO", [opt("seoTitle", "SEO title"), area("seoDescription", "SEO description", { nullable: true, default: null })]),
      int("views", "Views", 0, { readOnly: true, list: true }),
    ],
    indexes: [`create unique index if not exists posts_slug on posts(slug)`],
  },
  {
    key: "categories", table: "categories", title: "Categories", singular: "category", icon: "🏷️", section: "Content", orderBy: `"sortOrder", name`, slugFrom: "name",
    fields: [
      str("name", "Name", { required: true, list: true }),
      str("slug", "Slug", { list: true, help: "Leave empty to generate from the name." }),
      area("description", "Description", { nullable: true, default: null }),
      color("color", "Color", "#7c5cff", { list: true }),
      sort,
    ],
    indexes: [`create unique index if not exists categories_slug on categories(slug)`],
  },
  {
    key: "courses", table: "courses", title: "Courses", singular: "course", icon: "🎓", section: "Courses", orderBy: `"sortOrder", id`, slugFrom: "title",
    fields: [
      ...grouped("Content", [
        str("title", "Title", { required: true, list: true }),
        str("slug", "Slug"),
        area("summary", "Summary", { nullable: true, default: null }),
        md("description", "Description", { nullable: true, default: null }),
        img("coverImage", "Cover image"),
        area("outcomes", "What you will learn", { nullable: true, default: null, help: "One item per line." }),
        area("prerequisites", "Prerequisites", { nullable: true, default: null, help: "One per line." }),
      ]),
      ...grouped("Details", [
        f("status", "Status", "enum", { enumValues: COURSE_STATUS, list: true, default: "Draft" }),
        str("level", "Level", { list: true, default: "All levels" }),
        bool("isFree", "Free", true),
        opt("price", "Price", { help: "Shown when the course is not free, e.g. '$49'." }),
        opt("enrollUrl", "Enrol / buy link", { help: "Where to buy or enrol when not free." }),
        int("hours", "Estimated hours"),
        opt("sourceCodeUrl", "Source code URL"),
        opt("techTag", "Tech / version tag"),
        sort,
      ]),
    ],
    indexes: [`create unique index if not exists courses_slug on courses(slug)`],
  },
  {
    key: "modules", table: "modules", title: "Course modules", singular: "module", icon: "📦", section: "Courses", orderBy: `"courseId", "sortOrder"`,
    hint: "Modules group lessons inside a course.",
    fields: [
      f("courseId", "Course", "int", { kind: "Lookup", lookup: "courses", list: true, required: true, default: null }),
      str("title", "Title", { required: true, list: true }),
      area("description", "Description", { nullable: true, default: null }),
      sort,
    ],
  },
  {
    key: "lessons", table: "lessons", title: "Lessons", singular: "lesson", icon: "📘", section: "Courses", orderBy: `"moduleId", "sortOrder"`, slugFrom: "title",
    fields: [
      f("moduleId", "Module", "int", { kind: "Lookup", lookup: "modules", list: true, required: true, default: null }),
      str("title", "Title", { required: true, list: true }),
      str("slug", "Slug"),
      area("summary", "Summary", { nullable: true, default: null }),
      md("content", "Content"),
      opt("videoUrl", "Video URL", { help: "YouTube or Vimeo link. Embedded above the lesson text." }),
      int("durationMinutes", "Minutes"),
      bool("isPublished", "Published", false, { list: true }),
      sort,
    ],
  },
  {
    key: "issues", table: "issues", title: "Newsletter issues", singular: "issue", icon: "📨", section: "Newsletter", orderBy: `"publishedAt" desc`, slugFrom: "subject",
    hint: "Write an issue, then use “Email to subscribers” on its edit page.",
    fields: [
      str("subject", "Subject", { required: true, list: true }),
      str("slug", "Slug"),
      area("preview", "Preview", { nullable: true, default: null, help: "One or two lines shown in the archive and inbox preview." }),
      md("content", "Content"),
      bool("isPublished", "Show in public archive", false, { list: true }),
      f("publishedAt", "Issue date", "datetime", { list: true, default: now }),
      f("sentAt", "Emailed at", "datetime", { nullable: true, readOnly: true, list: true, default: null }),
      int("sentCount", "Emailed to", 0, { readOnly: true }),
    ],
    indexes: [`create unique index if not exists issues_slug on issues(slug)`],
  },
  {
    key: "subscribers", table: "subscribers", title: "Subscribers", singular: "subscriber", icon: "👥", section: "Newsletter", orderBy: `"createdAt" desc`,
    fields: [
      str("email", "Email", { required: true, list: true, email: true }),
      opt("name", "Name", { list: true }),
      bool("confirmed", "Confirmed", false, { list: true }),
      bool("unsubscribed", "Unsubscribed", false, { list: true }),
      opt("source", "Signed up from", { list: true, readOnly: true }),
      f("createdAt", "Joined", "datetime", { list: true, readOnly: true, default: now }),
      f("confirmedAt", "Confirmed at", "datetime", { nullable: true, readOnly: true, default: null }),
    ],
    extraColumns: [`token text not null default ''`],
    indexes: [`create unique index if not exists subscribers_email on subscribers(email)`, `create index if not exists subscribers_token on subscribers(token)`],
  },
  {
    key: "messages", table: "messages", title: "Contact messages", singular: "message", icon: "💬", section: "Inbox", orderBy: `"createdAt" desc`, canCreate: false,
    fields: [
      str("intent", "Intent", { list: true, readOnly: true }),
      str("name", "Name", { list: true, readOnly: true }),
      str("email", "Email", { list: true, readOnly: true }),
      str("subject", "Subject", { list: true, readOnly: true }),
      area("message", "Message", { readOnly: true }),
      bool("isRead", "Handled", false, { list: true }),
      area("notes", "Private notes", { nullable: true, default: null }),
      f("createdAt", "Received", "datetime", { list: true, readOnly: true, default: now }),
    ],
  },
  {
    key: "sponsor-packages", table: "sponsor_packages", title: "Sponsor packages", singular: "package", icon: "🤝", section: "Pages", orderBy: `"sortOrder"`,
    fields: [
      str("name", "Name", { required: true, list: true }),
      str("price", "Price", { list: true }),
      area("description", "Description", { nullable: true, default: null }),
      area("features", "Features", { nullable: true, default: null, help: "One per line." }),
      bool("highlight", "Highlight as most popular", false, { list: true }),
      bool("isActive", "Visible", true, { list: true }),
      sort,
    ],
  },
  {
    key: "tools", table: "tools", title: "Tools & resources", singular: "resource", icon: "🧰", section: "Pages", orderBy: `category, "sortOrder"`,
    fields: [
      str("name", "Name", { required: true, list: true }),
      area("description", "Description", { nullable: true, default: null }),
      opt("url", "Url", { list: true }),
      str("category", "Category", { list: true, default: "Tools", help: "e.g. AI video, Voice, SEO, Productivity, Template." }),
      str("icon", "Icon", { default: "🧰", help: "An emoji or short text shown as the icon." }),
      bool("isFeatured", "Show on home page", false, { list: true }),
      bool("isActive", "Visible", true, { list: true }),
      sort,
    ],
  },
  {
    key: "testimonials", table: "testimonials", title: "Testimonials", singular: "testimonial", icon: "⭐", section: "Pages", orderBy: `"sortOrder"`,
    fields: [
      str("name", "Name", { required: true, list: true }),
      opt("role", "Role", { list: true }),
      area("quote", "Quote", { required: true }),
      img("avatar", "Avatar"),
      f("courseId", "Course (optional)", "int", { kind: "Lookup", lookup: "courses", nullable: true, default: null }),
      bool("isActive", "Visible", true, { list: true }),
      sort,
    ],
  },
  {
    key: "faqs", table: "faqs", title: "FAQs", singular: "FAQ", icon: "❓", section: "Pages", orderBy: `page, "sortOrder"`,
    fields: [
      f("page", "Page", "enum", { enumValues: FAQ_PAGES, list: true, default: "General" }),
      f("courseId", "Course (optional, for course pages)", "int", { kind: "Lookup", lookup: "courses", nullable: true, default: null }),
      str("question", "Question", { required: true, list: true }),
      md("answer", "Answer"),
      sort,
    ],
  },
  {
    key: "nav-links", table: "nav_links", title: "Menu links", singular: "link", icon: "🔗", section: "Pages", orderBy: `location, "sortOrder"`,
    hint: "Extra links for the header or footer menus.",
    fields: [
      str("label", "Label", { required: true, list: true }),
      str("url", "Url", { required: true, list: true }),
      f("location", "Location", "enum", { enumValues: NAV_LOCATIONS, list: true, default: "Header" }),
      bool("newTab", "Open in new tab"),
      sort,
    ],
  },
  {
    key: "settings", table: "settings", title: "Site settings", singular: "settings", icon: "⚙️", section: "Settings", orderBy: "id", canCreate: false, canDelete: false,
    fields: [
      ...grouped("Brand", [
        str("siteName", "Site name", { list: true, default: "Code with Kapil" }),
        str("tagline", "Tagline", { help: "Shown next to the logo and in the footer." }),
        str("logoText", "Logo mark", { default: "K", help: "Short text inside the logo mark." }),
        img("logoImage", "Logo image (optional, replaces the mark)"),
        color("accentColor", "Accent colour", "#7b61ff"),
        color("accentColor2", "Highlight colour (badges, ticks, selection)", "#c8f560"),
        bool("darkByDefault", "Dark mode by default", true),
      ]),
      ...grouped("Author", [
        str("authorName", "Author name", { default: "Kapil Kaushal" }),
        str("authorTitle", "Author title"),
        img("authorPhoto", "Author photo"),
        area("authorShortBio", "Short bio (cards, author box)"),
        str("location", "Location"),
        area("authorBadges", "Badges", { help: "One badge per line, e.g. '.NET Backend Engineer'." }),
      ]),
      ...grouped("Announcement bar", [
        bool("announcementEnabled", "Show announcement bar"),
        opt("announcementText", "Announcement text"),
        opt("announcementUrl", "Announcement link"),
      ]),
      ...grouped("Home page", [
        str("heroEyebrow", "Hero eyebrow"),
        str("heroHeadline", "Hero headline"),
        str("heroHighlight", "Hero highlight words", { help: "Shown after the headline in the gradient colour." }),
        area("heroSubheadline", "Hero sub-headline"),
        str("heroPrimaryText", "Primary button text", { default: "Read the blog" }),
        str("heroPrimaryUrl", "Primary button link", { default: "/blog" }),
        str("heroSecondaryText", "Secondary button text", { default: "Browse courses" }),
        str("heroSecondaryUrl", "Secondary button link", { default: "/courses" }),
        area("homeStats", "Stats strip", { help: "One stat per line as 'value | label'. Use {posts}, {courses}, {lessons}, {subscribers} for live numbers." }),
        bool("showSpotlight", "Show latest-article spotlight", true),
        bool("showTestimonials", "Show testimonials", true),
        bool("showToolsOnHome", "Show tools section", true),
        int("homePostCount", "Recent posts on home", 6),
      ]),
      ...grouped("Navigation", [
        bool("navCourses", "Show Courses", true),
        bool("navNewsletter", "Show Newsletter", true),
        bool("navResources", "Show Resources", true),
        bool("navSponsor", "Show Sponsor", true),
        bool("navAbout", "Show About", true),
        str("navCtaText", "Subscribe button text", { default: "Subscribe" }),
      ]),
      ...grouped("Blog", [
        str("blogIntro", "Blog intro"),
        int("postsPerPage", "Posts per page", 9),
        opt("discussionUrl", "Discussion link", { help: "Link shown under every article, e.g. a GitHub Discussions page." }),
      ]),
      ...grouped("Courses", [str("coursesIntro", "Courses intro")]),
      ...grouped("Newsletter", [
        str("newsletterName", "Newsletter name", { default: "The Kapil Brief" }),
        area("newsletterPitch", "Newsletter pitch"),
        str("newsletterSchedule", "Schedule (e.g. Every Tuesday)"),
        str("newsletterTopics", "Topics", { help: "Comma separated." }),
        int("subscriberOffset", "Subscriber count offset", 0, { help: "Added to the real confirmed-subscriber count on the site (for readers you bring from another list)." }),
        bool("showSubscriberCount", "Show subscriber count", true),
        bool("doubleOptIn", "Require email confirmation (double opt-in)", true),
      ]),
      ...grouped("Sponsor", [
        md("sponsorIntro", "Sponsor page intro"),
        area("sponsorMetrics", "Audience metrics", { help: "One per line: 'value | label'." }),
        area("sponsorSteps", "How it works", { help: "One step per line." }),
        area("sponsorLogos", "Past sponsor logos", { help: "One logo image URL per line (optional)." }),
      ]),
      ...grouped("About", [
        md("aboutContent", "About page content"),
        str("aboutTopics", "Topics I write about", { help: "Comma separated topics shown as cards." }),
      ]),
      ...grouped("Contact & social", [
        opt("contactEmail", "Public email"),
        str("contactResponseNote", "Response time note"),
        str("contactIntents", "Contact reasons", { default: "Sponsorship,Consulting,Collaboration,Suggest a topic,Just saying hi", help: "Comma separated choices in the contact form." }),
        opt("linkedInUrl", "LinkedIn URL"),
        opt("gitHubUrl", "GitHub URL"),
        opt("youTubeUrl", "YouTube URL"),
        opt("xUrl", "X / Twitter URL"),
        opt("instagramUrl", "Instagram URL"),
        opt("tipJarUrl", "Buy-me-a-coffee URL"),
      ]),
      ...grouped("SEO & footer", [
        str("siteUrl", "Public site URL (for RSS, sitemap, emails)", { help: "e.g. https://codewithkapil.netlify.app — change it when you move to your own domain." }),
        area("metaDescription", "Default meta description"),
        img("ogImage", "Default social share image"),
        str("footerText", "Footer text"),
        bool("cookieBanner", "Show cookie notice", true),
        area("headHtml", "Extra <head> HTML", { nullable: true, default: null, help: "Raw HTML added to <head>, e.g. an analytics snippet. Only admins can edit this." }),
      ]),
      ...grouped("Email (SMTP)", [
        opt("smtpHost", "SMTP host", { help: "Leave empty to skip sending; links are then written to the server log." }),
        int("smtpPort", "SMTP port", 587),
        opt("smtpUser", "SMTP username"),
        opt("smtpPassword", "SMTP password", { kind: "Password" }),
        opt("smtpFrom", "From address"),
        bool("smtpSsl", "Use SSL/TLS (port 465)", false, { help: "Turn on for port 465. Leave off for port 587 (STARTTLS is used automatically)." }),
        bool("notifyOnContact", "Email me on new contact messages", true),
      ]),
    ],
  },
];

/** Tables that are not content types in the admin panel. */
export const SYSTEM_TABLES = [
  `create table if not exists admin_users (id serial primary key, email text not null unique, "passwordHash" text not null, "mustChangePassword" boolean not null default false)`,
  `create table if not exists media (key text primary key, name text not null, size integer not null, "contentType" text not null, "createdAt" timestamptz not null default now())`,
  `create table if not exists rate_limits (key text primary key, "windowStart" timestamptz not null, count integer not null)`,
];

export const findEntity = (key: string) => ENTITIES.find((e) => e.key === key.toLowerCase());

/** The label shown for a row in lists, lookups and messages. */
export function rowLabel(row: Record<string, unknown>): string {
  for (const n of ["title", "siteName", "name", "subject", "question", "label", "email"]) {
    const v = row[n];
    if (typeof v === "string" && v.length) return v;
  }
  return `#${row.id}`;
}
