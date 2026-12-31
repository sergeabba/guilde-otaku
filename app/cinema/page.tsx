import type { Metadata } from "next";
import { pageMetadata } from "../../lib/og/page-meta";
import { getCinemaRows, type CinemaItem } from "../../lib/cinema";
import { driveFolder, getGuildVideos, type GuildCollection } from "../../lib/drive";
import CinemaClient from "./CinemaClient";
import { getNativeCinemaSources } from "../../lib/cinema-native";

type CinemaParams = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
};

const videoId = (value: string | string[] | undefined) =>
  typeof value === "string" && /^[A-Za-z0-9_-]{10,100}$/.test(value)
    ? value : null;

export async function generateMetadata(
  { searchParams }: CinemaParams
): Promise<Metadata> {
  const id = videoId((await searchParams).video);

  if (id && driveFolder()) {
    const video = (await getGuildVideos().catch(() => []))
      .flatMap(c => c.videos)
      .find(v => v.id === id);

    if (video) {
      const path = `/cinema?video=${encodeURIComponent(id)}`;
      const title = `${video.title} · Cinéma de la Guilde Otaku`;
      const description = (
        video.description?.trim() ||
        "Regarde cette vidéo de la Guilde Otaku directement sur le site."
      ).slice(0, 200);

      const image = {
        url: `/api/og/atelier?f=${encodeURIComponent("drive:" + id)}`,
        width: 1200,
        height: 630,
        type: "image/jpeg",
        alt: video.title
      };

      return {
        title,
        description,
        alternates: { canonical: path },
        openGraph: {
          title,
          description,
          url: path,
          siteName: "Guilde Otaku",
          locale: "fr_FR",
          type: "website",
          images: [image]
        },
        twitter: {
          card: "summary_large_image",
          title,
          description,
          images: [image.url]
        }
      };
    }
  }

  return pageMetadata(
    "cinema", "/cinema", "Le Cinéma Otaku",
    "Bandes-annonces, vidéos de la Guilde et où regarder les animes en France."
  );
}

/** Une série au hasard parmi les dix plus populaires qui ont une image et un synopsis. */
function pickHero(series: CinemaItem[]): CinemaItem | null {
  const candidates = series.filter((i) => i.backdrop && i.overview).slice(0, 10);
  return candidates.length ? candidates[Math.floor(Math.random() * candidates.length)] : null;
}

export default async function CinemaPage(
  { searchParams }: CinemaParams
) {
  const id = videoId((await searchParams).video);
  const [rows, guild, nativeSources] = await Promise.all([
    getCinemaRows().catch(() => null),
    // Le lien du dossier suffit : vidéos lues dans la vue publique de Drive (ou l'API si une clé existe).
    driveFolder()
      ? getGuildVideos().then((c): { collections: GuildCollection[]; error?: string } => ({ collections: c })).catch((e: unknown) => ({ collections: [] as GuildCollection[], error: e instanceof Error ? e.message : "Google Drive indisponible." }))
      : Promise.resolve(null),
    getNativeCinemaSources(),
  ]);
  // Affiche à la une : tirée au hasard parmi les séries populaires qui ont une image et un synopsis.
  const hero = pickHero(rows?.series ?? []);
  const initialVideo = (guild?.collections ?? [])
    .flatMap(c => c.videos)
    .find(v => v.id === id) ?? null;

  return <CinemaClient rows={rows} hero={hero} guild={guild}
    initialVideo={initialVideo} nativeSources={nativeSources} />;
}
