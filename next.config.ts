import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  // Розробка з телефона в локальній мережі (QR-міст каліграфа): доступ до dev-сервера за IP.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local"],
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
