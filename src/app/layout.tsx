import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import { getSite } from "@/lib/api";
import { shareImage, siteBase } from "@/lib/seo";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });
// Display face: a grotesque with optical sizes, tight and characterful at headline sizes
const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"], axes: ["opsz", "wdth"] });
const serif = Instrument_Serif({ variable: "--font-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });

export async function generateMetadata(): Promise<Metadata> {
  const { settings: s } = await getSite();
  const bing = verificationCode(s.bingVerification);
  return {
    metadataBase: siteBase(s.siteUrl),
    title: { default: `${s.siteName} — ${s.tagline}`, template: `%s · ${s.siteName}` },
    description: s.metaDescription,
    openGraph: { siteName: s.siteName, type: "website", images: s.ogImage ? [shareImage(s.ogImage)] : undefined },
    twitter: { card: "summary_large_image" },
    alternates: { types: { "application/rss+xml": "/rss.xml" } },
    verification: { google: verificationCode(s.googleVerification), other: bing ? { "msvalidate.01": bing } : undefined },
  };
}

/** Accepts the bare code or the whole <meta … content="code"> tag pasted from Search Console. */
const verificationCode = (v: string | null | undefined) => (/content\s*=\s*["']([^"']+)["']/i.exec(v ?? "")?.[1] ?? v ?? "").trim() || undefined;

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

function safeColor(value: string | null | undefined, fallback: string) {
  return value && /^#[0-9a-f]{3,8}$/i.test(value.trim()) ? value.trim() : fallback;
}
