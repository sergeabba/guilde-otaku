import type { Metadata } from "next";
import LiensClient, { type LinkFace, type LinkMember, type CommunityGroup, type Citation } from "./LiensClient";
import { getPublicMembers } from "../../lib/members-server";
import { toStudio, mentions } from "../../lib/studio-data";
import { listRelations } from "../../lib/relations";
import { listTeams } from "../../lib/teams";
import { culturalAffinities } from "../../lib/relations-logic";

export const metadata: Metadata = {
  title: "Liens | Guilde Otaku",
  description: "Les liens de la Guilde Otaku : duos, rivalités, mentors, affinités culturelles et vie de communauté.",
  alternates: { canonical: "/liens" },
};
export const revalidate = 600;

// Trois familles séparées : liens personnels (déclarés par l'admin, accord des deux membres),
// affinités culturelles (favoris réellement partagés) et liens de communauté (équipes, distinctions).
export default async function LiensPage() {
  const [all, rel, tm] = await Promise.all([
    getPublicMembers(),
    listRelations(true).catch(() => ({ available: false, relations: [] })),
    listTeams(true).catch(() => ({ available: false, teams: [] })),
  ]);
  const studio = all.map(toStudio);
  const visible = new Set(studio.map((m) => m.id));
  const face = (src: string | null, pos: string, z: number): LinkFace | null => (src ? { src, pos, z } : null);
  const members: LinkMember[] = studio.map((m) => ({
    id: m.id, name: m.name, rank: m.rank, romaji: m.romaji, accent: m.accent,
    anime: face(m.anime, m.animePos, m.animeZoom), real: face(m.real, m.realPos, m.realZoom),
  }));

  const bonds = rel.relations.filter((r) => visible.has(r.member_a) && visible.has(r.member_b));
  const affinities = culturalAffinities(studio.map((m) => ({ id: m.id, works: m.works.map((w) => ({ title: w.title, raw: w.raw })) }))).slice(0, 240);
  const teams: CommunityGroup[] = tm.teams.map((t) => ({ id: t.id, name: t.name, sport: t.sport, color: t.color, members: t.slots.map((s) => s.memberId).filter((id) => visible.has(id)) })).filter((t) => t.members.length > 1);
  // Distinctions qui citent un autre membre (dans le titre ou la description de la distinction).
  const citations: Citation[] = [];
  for (const m of studio) for (const a of m.awards) for (const o of studio) {
    if (o.id !== m.id && mentions(`${a.title} ${a.description ?? ""}`, o)) citations.push({ from: m.id, to: o.id, award: a.title });
  }

  return <LiensClient members={members} bonds={bonds} available={rel.available} affinities={affinities} teams={teams} citations={citations} />;
}
