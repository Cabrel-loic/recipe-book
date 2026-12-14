import type { NextConfig } from "next";

const djangoApiUrl = (
  process.env.DJANGO_API_INTERNAL_URL ?? "http://127.0.0.1:9000"
).replace(/\/+$/, "");

const nextConfig: NextConfig = {
  skipTrailingSlashRedirect: true,
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${djangoApiUrl}/api/:path*/`,
      },
    ];
  },
};

export default nextConfig;
