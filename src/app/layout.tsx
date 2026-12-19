import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { getSite } from "@/lib/api";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
// Display face: a grotesque with optical sizes, tight and characterful at headline sizes
const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"], axes: ["opsz", "wdth"] });
const serif = Instrument_Serif({ variable: "--font-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSite();
  return {
    metadataBase: siteBase(s.siteUrl),
    title: { default: `${s.siteName} — ${s.tagline}`, template: `%s · ${s.siteName}` },
    description: s.metaDescription,
    openGraph: { siteName: s.siteName, type: "website", images: s.ogImage ? [s.ogImage] : undefined },
    twitter: { card: "summary_large_image" },
    alternates: { types: { "application/rss+xml": "/rss.xml" } },
    icons: {
      icon:
        "data:image/svg+xml," +
        encodeURIComponent(
          "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect rx='14' width='64' height='64' fill='#0b0b10'/><rect x='44' y='44' width='8' height='8' rx='2' fill='#c8f560'/><text x='50%' y='58%' text-anchor='middle' dominant-baseline='middle' font-family='Arial' font-weight='700' font-size='32' fill='white'>K</text></svg>",
        ),
    },
  };
}

// Applies the visitor's saved theme before first paint, so there is no flash.
const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(t)document.documentElement.setAttribute('data-theme',t)}catch(e){}})()`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { settings: s } = await getSite();
  return (
    <html
      lang="en"
      data-theme={s.darkByDefault ? "dark" : "light"}
      className={`${geist.variable} ${geistMono.variable} ${serif.variable} ${display.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <style>{`:root{--accent:${safeColor(s.accentColor, "#7b61ff")};--accent-2:${safeColor(s.accentColor2, "#c8f560")}}`}</style>
      </head>
      <body>{children}</body>
    </html>
  );
}

/** The site's public address for absolute links: Settings → Public site URL, then Netlify's URL, then localhost. */
function siteBase(siteUrl: string | null | undefined): URL {
  for (const candidate of [siteUrl, process.env.URL, process.env.DEPLOY_PRIME_URL]) {
    const v = candidate?.trim();
    if (!v) continue;
    try {
      return new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`); // "codewithkapil.com" works too
    } catch { /* not a valid address: try the next one */ }
  }
  return new URL("http://localhost:3000");
}

function safeColor(value: string | null | undefined, fallback: string) {
  return value && /^#[0-9a-f]{3,8}$/i.test(value.trim()) ? value.trim() : fallback;
}
