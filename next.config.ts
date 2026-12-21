import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: { unoptimized: true },
  // Baseline security headers for every page (search engines and browsers treat a site without them as less trustworthy).
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), browsing-topics=()" },
      ],
    }];
  },
  // On Netlify, images are resized by its image service (see src/lib/img.ts).
  env: { IMG_CDN: process.env.NETLIFY ? "1" : "" },
  // The embedded local database ships WebAssembly files, so it is loaded from node_modules as-is.
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;
