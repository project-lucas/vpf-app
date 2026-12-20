import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: __dirname,
  // la démo (npm run demo) compile à part : elle peut tourner à côté du dev
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // la pastille de Next couvrirait l'onglet Programme
  devIndicators: process.env.NEXT_DIST_DIR ? false : undefined,
  experimental: {
    // Cache client des pages dynamiques : revenir sur un onglet visité il y a
    // moins de 30 s est instantané (pas d'aller-retour serveur). Les server
    // actions purgent ce cache via revalidatePath, donc jamais de donnée
    // périmée après une mutation.
    staleTimes: { dynamic: 30 },
  },
  headers: async () => [
    {
      source: "/sw.js",
      headers: [
        { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        { key: "Service-Worker-Allowed", value: "/" },
      ],
    },
  ],
};

export default nextConfig;
