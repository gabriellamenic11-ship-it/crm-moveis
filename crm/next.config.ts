import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A página inicial abre direto em Negócios.
  redirects: async () => [{ source: "/", destination: "/negocios", permanent: false }],
  // Fotos dos produtos vêm só da pasta pública "fotos-produtos" do Supabase deste projeto.
  images: {
    remotePatterns: [new URL(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/fotos-produtos/**`)],
  },
  // cacheComponents e partialPrefetching ficam desligados: o adaptador da Cloudflare (OpenNext)
  // travava as páginas públicas com eles ligados (teste de 2026-11-14).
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
