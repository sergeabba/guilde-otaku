// Liens de la Guilde : données de la page /liens et du bloc « Ses liens » des fiches. Module serveur.
import type { Member } from "../data/members";
import { listRelations } from "./relations";
import { culturalAffinities, type MemberRelation } from "./relations-logic";
import { listTeams } from "./teams";
import { linkMember, sharedAwards, worksOf, type LiensData } from "./liens-view";

export type { LiensData, LinkMember } from "./liens-view";
import type { LinkMember } from "./liens-view";

export async function liensData(members: Member[]): Promise<LiensData> {
  const [rel, tm] = await Promise.all([
    listRelations(true).catch(() => ({ available: false, relations: [] as MemberRelation[] })),
    listTeams(true).catch(() => ({ available: false, teams: [] })),
  ]);
  const visible = new Set(members.map((m) => m.id));
  return {
    available: rel.available,
    members: members.map(linkMember),
    bonds: rel.relations.filter((r) => visible.has(r.member_a) && visible.has(r.member_b)),
    affinities: culturalAffinities(members.map((m) => ({ id: m.id, works: worksOf(m) }))),
    teams: tm.teams
      .map((t) => ({ id: t.id, name: t.name, sport: t.sport, color: t.color, members: [...new Set(t.slots.map((s) => s.memberId))].filter((id) => visible.has(id)) }))
      .filter((t) => t.members.length > 1),
    awards: sharedAwards(members),
  };
}

/** Bloc « Ses liens » d'une fiche : liens publiés du membre et ses plus fortes affinités. */
export interface MemberLinksData { bonds: MemberRelation[]; affinities: { other: number; shared: string[] }[]; people: LinkMember[] }
export async function memberLinks(id: number, members: Member[]): Promise<MemberLinksData> {
  const me = members.find((m) => m.id === id);
  if (!me) return { bonds: [], affinities: [], people: [] };
  const visible = new Set(members.map((m) => m.id));
  const rel = await listRelations(true).catch(() => ({ available: false, relations: [] as MemberRelation[] }));
  const bonds = rel.relations.filter((r) => (r.member_a === id || r.member_b === id) && visible.has(r.member_a) && visible.has(r.member_b));
  const mine = worksOf(me);
  const affinities = mine.length
    ? culturalAffinities(members.map((m) => ({ id: m.id, works: m.id === id ? mine : worksOf(m) })))
      .filter((x) => x.a === id || x.b === id)
      .slice(0, 4)
      .map((x) => ({ other: x.a === id ? x.b : x.a, shared: x.shared }))
    : [];
  const ids = new Set<number>([id, ...bonds.flatMap((r) => [r.member_a, r.member_b]), ...affinities.map((x) => x.other)]);
  return { bonds, affinities, people: members.filter((m) => ids.has(m.id)).map(linkMember) };
}
