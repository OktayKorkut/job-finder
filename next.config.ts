import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is per-user and rendered on request, so Cache Components stay off.
  experimental: {
    // CV uploads are limited to 4 MB; the rest is room for multipart overhead.
    serverActions: { bodySizeLimit: "4400kb" },
  },
  serverExternalPackages: ["mammoth"],
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
};

export default nextConfig;
