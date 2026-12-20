import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  // On Netlify, images are resized by its image service (see src/lib/img.ts).
  env: { IMG_CDN: process.env.NETLIFY ? "1" : "" },
  // The embedded local database ships WebAssembly files, so it is loaded from node_modules as-is.
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;
