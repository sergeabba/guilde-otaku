import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  images: {
    // Formats modernes pour de meilleures performances
    formats: ["image/avif", "image/webp"],
    // Tailles de device standard pour le responsive
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    // Remote patterns pour Supabase Storage et autres sources externes
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "*.supabase.in",
        pathname: "/storage/v1/object/public/**",
      },
      // AniList CDN (covers bibliothèque)
      {
        protocol: "https",
        hostname: "s4.anilist.co",
        pathname: "/file/anilistcdn/**",
      },
      // TMDB (covers bibliothèque fallback)
      {
        protocol: "https",
        hostname: "image.tmdb.org",
        pathname: "/t/p/**",
      },
      // MangaDex (covers bibliothèque fallback)
      {
        protocol: "https",
        hostname: "uploads.mangadex.org",
        pathname: "/covers/**",
      },
    ],
  },
  // Affiches des Awards : polices et portraits lus sur le disque par la fonction serveur.
  outputFileTracingIncludes: {
    "/api/awards/poster": ["./assets/fonts/*.ttf", "./public/photos/**", "./public/anime/**"],
    // Cartes de collection et fiches téléchargeables : polices des familles artistiques.
    "/api/card/member": ["./assets/fonts/**"],
    "/api/admin/card-preview": ["./assets/fonts/**"],
    // Cartes de relation Kizuna : mêmes polices.
    "/api/card/bond": ["./assets/fonts/**"],
    "/api/admin/bond-preview": ["./assets/fonts/**"],
  },
  // Compression activée
  compress: true,
  // Optimisation du bundle
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
