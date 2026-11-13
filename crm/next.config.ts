import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A página inicial abre direto em Negócios.
  redirects: async () => [{ source: "/", destination: "/negocios", permanent: false }],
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
