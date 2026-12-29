# Code with Kapil

Personal website for Kapil Kaushal: articles, free courses, a weekly newsletter and sponsorships on **.NET, AI and Cloud**, with a full admin panel.

| Part | Stack |
|---|---|
| Frontend | **React 19** with **Next.js 16** (App Router, server components) |
| Backend | **Node.js** API routes in the same project (`/api/*`), run as Netlify Functions |
| Database | **Postgres**: Neon free tier in production; an embedded Postgres (PGlite) locally, no install needed |
| Uploads | **Netlify Blobs** in production, `.data/uploads` locally |
| Hosting | **Netlify** free plan |

## Run it locally

```powershell
npm install
copy .env.example .env.local   # then set ADMIN_PASSWORD in .env.local
npm run dev
```

Open http://localhost:3000. The database is created in `.data/pglite` on the first request and filled with the starter content (posts, courses, settings).

**Admin panel:** http://localhost:3000/admin. Sign in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env.local`; you are asked to change the password after the first sign-in. To start over with a fresh local database, stop the server and delete the `.data` folder.

**Use the live database locally:** put the Neon connection string in `.env.local` as `DATABASE_URL=…` and restart `npm run dev`. Your computer and the deployed site then share the same content, so every change is live within about five minutes (visitors get a saved copy of each page; saving in the live admin panel refreshes it at once). The admin panel shows a warning while this is on, local page views are not counted, and files are uploaded from the live admin panel. Never put the connection string in a file that git tracks.

## Deploy to Netlify (free)

1. **Create the database.** Sign up at [neon.tech](https://neon.tech) (free plan), create a project and copy its connection string (`postgresql://…`).
2. **Create the site.** In Netlify choose *Add new site → Import an existing project*, pick this GitHub repository and keep the detected settings (`npm run build`, publish `.next`).
3. **Add environment variables** (*Site configuration → Environment variables*):
   - `DATABASE_URL`: the Neon connection string
   - `ADMIN_EMAIL` and `ADMIN_PASSWORD`: the first admin account (change the password after signing in)
4. **Deploy.** Tables and starter content are created on the first visit.
5. In **Admin → Site settings → SEO & footer**, set **Public site URL** to your Netlify address (and later to your own domain) so RSS, sitemap and email links are right.

**Own domain later:** add it in Netlify under *Domain management*, then update **Public site URL** in Site settings. Nothing else changes.

Free-plan limits to know about:
- Netlify's free plan has a monthly credit allowance; a personal site normally stays well inside it.
- Neon's free database sleeps when idle, so the first visit after a quiet spell takes a second or two longer.
- Uploads are limited to 4 MB per file (a Netlify Functions limit). Use YouTube or Vimeo links for videos.
- Sending a newsletter runs inside one request, so for a large list move to an email service's API later (see *Email* below).

## What's in it

**Public site**
- Home: announcement bar, hero with newsletter signup, live stats, latest-article spotlight, courses, recent posts, author strip, toolkit, projects, interview-prep teaser, "why free", testimonials, newsletter band with the issue format
- Blog: a sponsor slot in every article (your sponsor, or a link to your sponsor page), categories, tags, search, pagination, popular and featured posts, series with previous/next, table of contents, reading progress, code highlighting with copy buttons, share buttons, related posts, author box, view counts, JSON-LD
- Courses: catalogue, "where should I start?" cards, "X of Y lessons published" progress, "coming soon" courses, course page (outcomes, curriculum, testimonials, FAQ), lessons with YouTube/Vimeo embeds and progress saved in the browser
- Newsletter: signup forms, double opt-in, confirm/unsubscribe pages, public issue archive
- Tools: every tool I use, grouped by category with jump links (16 open-source AI video, motion, 3D, voice, SEO and productivity tools)
- Projects: open-source kits and things built in public, with source and demo links
- Free downloads: subscribers get a PDF (starts with a 24-question .NET interview cheat sheet); promoted on home, articles, the newsletter page and after the quiz, and delivered after the email is confirmed
- Topic hubs (`/topics/<category>`): start-here articles, the topic's course, series, tags and all articles
- Interview prep: a free quiz by topic (.NET, EF Core, Azure, AI, DevOps) with instant feedback, explanations, a score and a learning path for the topics you missed
- Sponsor, About (timeline and AI toolkit), Contact (with intent picker), Privacy
- Ctrl+K search, dark/light mode, RSS (`/rss.xml`), sitemap, robots.txt, Open Graph tags, cookie notice, rate-limited forms with a bot honeypot

**Admin panel** (`/admin`)
- Dashboard: posts, subscribers, courses, messages, 30-day signup chart, most-read posts
- Edit everything: posts, categories, courses, modules, lessons, newsletter issues, subscribers, contact messages, sponsor packages, tools, projects, interview questions, free downloads, testimonials, FAQs, menu links
- **Site settings**: colours, logo, author bio and photo, hero text, home sections, navigation, announcement bar, newsletter, sponsor and about pages, social links, SEO, extra `<head>` HTML (analytics), SMTP email
- Markdown editor with preview, image uploads, media library, Ctrl+S to save
- Email a newsletter issue to all confirmed subscribers (with a test send), export subscribers as CSV

## Email

Add SMTP details under **Admin → Site settings → Email (SMTP)**, for example Brevo's free plan or a Gmail app password. A saved Resend key wins over SMTP; use **Remove saved** next to it to switch. All emails share one layout in `src/server/email-template.ts`, with pictures in `public/images/email`. Until email is set up, confirmation links and newsletters are written to the function log (Netlify → Logs → Functions).

## Project layout

- `src/app/(site)`: public pages (server components)
- `src/app/admin`: admin panel (client components, generated from `/api/admin/schema`)
- `src/app/api/[...path]/route.ts`: the Node.js API entry point
- `src/server`: the backend: database (`db.ts`), content types (`registry.ts`), API routes (`routes/`), email, uploads, Markdown, sign-in
- `src/server/seed-data.json`: starter content added on the first run

## Adding a new content type

1. Add an entry to `ENTITIES` in `src/server/registry.ts` with its fields.
2. Bump `SCHEMA_VERSION` in `src/server/db.ts` so the new table is created on the next start. (For a new column on an existing table, also add an `alter table … add column if not exists …` statement in `setup()`.)

The admin list and edit screens are generated from the registry, so no admin code is needed. To show the new content on the public site, add a route in `src/server/routes/public.ts` and a page under `src/app/(site)`.
