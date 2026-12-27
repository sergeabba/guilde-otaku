import { unstable_cache } from "next/cache";
import { createPerformanceCache } from "../../lib/awards/performance-cache";
import type { Metadata } from "next";
import AwardsClient, { type HallFace } from "./AwardsClient";
import { awardsMembers as studioMembers } from "../../lib/awards/members";
import { hallOfFame } from "../../lib/awards/hall";
import { publicAwards } from "../../lib/awards/server";
import { editionShowcase, showcaseYear } from "../../lib/awards/showcase";
import { primeArchive } from "../../lib/awards/archive-server";
import { archiveReadFailed } from "../../lib/awards/archive-source";


type PublicProjection = Awaited<ReturnType<typeof publicAwards>>;

class PublicProjectionNotCacheable extends Error {
  constructor(public readonly projection: PublicProjection) {
    super("Projection publique non disponible.");
  }
}

const sharedPublicProjection = unstable_cache(
  async (slug: string | null) => {
    const data = await publicAwards(slug);

    if (!data.available || data.demo) {
      throw new PublicProjectionNotCacheable(data);
    }

    return { data, loadedAt: Date.now() };
  },
  ["awards-public-performance-774f3d6c59174d1982a85063b8491849"],
  {
    revalidate: 12,
    tags: ["awards-public-performance"],
  },
);

const warmPublicProjection =
  createPerformanceCache<PublicProjection>(
    3000,
    2,
    data => data.available && !data.demo,
  );

const warmPublicMembers =
  createPerformanceCache<Awaited<ReturnType<typeof studioMembers>>>(
    10000,
    1,
    members => members.length > 0,
  );

async function readPublicAwards(slug: string | null) {
  // Les autres editions restent accessibles sans multiplier
  // les entrees du cache partage.
  if (slug && slug !== "awards-2026") {
    return publicAwards(slug);
  }

  return warmPublicProjection(slug ?? "current", async () => {
    try {
      const cached = await sharedPublicProjection(slug);

      if (Date.now() - cached.loadedAt <= 20000) {
        return cached.data;
      }
    } catch (error) {
      if (error instanceof PublicProjectionNotCacheable) {
        return error.projection;
      }
    }

    // Repli sur la lecture existante en cas de cache indisponible.
    return publicAwards(slug);
  });
}

export const metadata: Metadata = {
  other: {
    "awards-rapid-ui": "3d44b2d3875745baa699c1c6ee505d83", "awards-performance": "774f3d6c59174d1982a85063b8491849", "awards-autosave": "e783519740084696bd32dd091126c154" },
  title: "Awards | Guilde Otaku",
  description: "Guilde Otaku Awards : la cérémonie de la Guilde, ses catégories, ses nommés et le Hall of Fame des distinctions.",
  alternates: { canonical: "/awards" },
};
// Rendu à la demande : la phase (compte à rebours, ouverture du vote) dépend de l'heure, et
// la projection publique ne contient jamais de décompte (voir lib/awards/server.ts).
export const dynamic = "auto";

export default async function AwardsPage({ searchParams }: { searchParams: Promise<{ edition?: string }> }) {
  const { edition } = await searchParams;
  const [data, members] = await Promise.all([
    readPublicAwards(typeof edition === "string" ? edition.slice(0, 40) : null),
    warmPublicMembers("members", () => studioMembers()).catch(() => []),
    primeArchive(),
  ]);
  // Hall of Fame : distinctions réellement enregistrées dans les fiches publiques.
  const hall = hallOfFame(members.map((m) => ({ id: m.id, name: m.name, first: m.first, alias: m.alias, awards: m.awards })));
  const inHall = new Set(hall.flatMap((e) => e.memberIds));
  const faces: HallFace[] = members.filter((m) => inHall.has(m.id)).map((m) => ({
    id: m.id, name: m.name, rank: m.rank, accent: m.accent,
    anime: m.anime, real: m.real, animePos: m.animePos, realPos: m.realPos, animeZoom: m.animeZoom, realZoom: m.realZoom,
  }));
  // Vitrine : la dernière édition archivée avant l'édition affichée (archives officielles).
  const shownYear = data.edition?.year ?? new Date().getFullYear();
  const sy = data.edition && data.edition.year < new Date().getFullYear() ? null : showcaseYear(shownYear);
  const showcase = sy ? editionShowcase(sy) : null;
  const stale = archiveReadFailed();
  return (
    <>
      {stale && (
        <p role="status" className="gk-wrap" style={{ margin: "12px auto", padding: "10px 14px", border: "2px solid var(--gk-hanko)", background: "var(--gk-surface)", color: "var(--gk-text)" }}>
          Les archives enregistrées n&apos;ont pas pu être lues : le palmarès historique affiché peut ne pas être à jour. Réessaie dans quelques minutes.
        </p>
      )}
      <AwardsClient data={data} hall={hall} faces={faces} showcase={showcase} />
    </>
  );
}
