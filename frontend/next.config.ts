import type { NextConfig } from "next";

// Static export: `next build` writes plain HTML/JS/CSS to ./out, which
// Cloudflare serves. All live data comes from the Python API over HTTPS and
// WebSockets, so no Next.js server is needed at request time.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
