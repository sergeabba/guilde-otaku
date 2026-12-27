import type { Metadata } from "next";
import AwardsClient, { type HallFace } from "./AwardsClient";
import { awardsMembers as studioMembers } from "../../lib/awards/members";
import { hallOfFame } from "../../lib/awards/hall";
import { publicAwards } from "../../lib/awards/server";
import { editionShowcase, showcaseYear } from "../../lib/awards/showcase";
import { primeArchive } from "../../lib/awards/archive-server";
import { archiveReadFailed } from "../../lib/awards/archive-source";

export const metadata: Metadata = {
  other: { "awards-autosave": "e783519740084696bd32dd091126c154" },
  title: "Awards | Guilde Otaku",
  description: "Guilde Otaku Awards : la cérémonie de la Guilde, ses catégories, ses nommés et le Hall of Fame des distinctions.",
  alternates: { canonical: "/awards" },
};
// Rendu à la demande : la phase (compte à rebours, ouverture du vote) dépend de l'heure, et
// la projection publique ne contient jamais de décompte (voir lib/awards/server.ts).
export const dynamic = "force-dynamic";

export default async function AwardsPage({ searchParams }: { searchParams: Promise<{ edition?: string }> }) {
  const { edition } = await searchParams;
  const [data, members] = await Promise.all([
    publicAwards(typeof edition === "string" ? edition.slice(0, 40) : null),
    studioMembers().catch(() => []),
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
