import type { MetadataRoute } from "next";
import { NAV } from "./config/nav";

const SITE_URL = "https://guilde-otaku.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...NAV.map((entry): MetadataRoute.Sitemap[number] => ({
      url: `${SITE_URL}${entry.href}`,
      changeFrequency: entry.id === "membres" ? "weekly" : "monthly",
      priority: entry.id === "membres" ? 1 : 0.7,
    })),
    { url: `${SITE_URL}/a-l-honneur`, changeFrequency: "weekly", priority: 0.6 },
  ];
}
