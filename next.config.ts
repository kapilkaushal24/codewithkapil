import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  // The embedded local database ships WebAssembly files, so it is loaded from node_modules as-is.
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;
