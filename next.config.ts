import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-DNS-Prefetch-Control", value: "on" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const EXPORT_FILES = [
  "./public/photos/**",
  "./public/anime/**",
  "./public/_opt/cutout/**",
  "./public/series-logos/**",
  "./public/ranks/**",
  "./public/covers/**",
  "./public/emblem.png",
  "./assets/fonts/export/**",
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
  // Les exports (studio de téléchargement, carte, aperçus de lien) lisent les images et polices
  // sur le disque au lieu de se rappeler en HTTP : on les joint aux fonctions concernées.
  outputFileTracingIncludes: {
    "/api/export/member": EXPORT_FILES,
    "/api/card/member": EXPORT_FILES,
    "/api/og/**": ["./assets/fonts/*.ttf", "./public/photos/**", "./public/anime/**", "./public/series-logos/**", "./public/ranks/**"],
  },
  // Compression activée
  compress: true,
  // Optimisation du bundle
  experimental: {
    optimizePackageImports: ["lucide-react", "framer-motion"],
  },
  // Le Quartier général est retiré : les anciens liens reviennent à l'accueil.
  async redirects() {
    return [
      { source: "/qg", destination: "/", permanent: true },
      { source: "/qg/:path*", destination: "/", permanent: true },
    ];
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
