import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* Permiso para interactuar desde la IP de tu red local */
  allowedDevOrigins: ['192.168.1.88', 'localhost'],

  /* config options here */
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
};

export default nextConfig;