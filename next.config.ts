import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page reads the voter's session cookie, so the app is fully dynamic:
  // no Cache Components / partial prerendering.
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
