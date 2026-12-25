import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Keep the scaffold free of auto-generated agent instruction files (Next.js
  // otherwise writes AGENTS.md on `next dev` / `next build`).
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
    ],
  },
  turbopack: {
    rules: {
      // Tailwind CSS v4 is compiled by the Turbopack loader configured by
      // create-next-app for Next.js 16.5.
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
