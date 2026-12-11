// Liens de la Guilde : données de la page /liens et du bloc « Ses liens » des fiches. Module serveur.
import type { Member } from "../data/members";
import { listRelations } from "./relations";
import type { MemberRelation } from "./relations-logic";
import { affinitiesOf, computeAffinities, universeGroups, type Reason } from "./affinity";
import { affinityConfig, affinityInputs } from "./affinity-server";
import { listTeams } from "./teams";
import { seriesOrigin } from "./series-logo";
import { linkMember, sharedAwards, type LiensData } from "./liens-view";

export type { LiensData, LinkMember } from "./liens-view";
import type { LinkMember } from "./liens-view";

export async function liensData(members: Member[]): Promise<LiensData> {
  const [rel, tm, inputs, { config }] = await Promise.all([
    listRelations(true).catch(() => ({ available: false, relations: [] as MemberRelation[] })),
    listTeams(true).catch(() => ({ available: false, teams: [] })),
    affinityInputs(members),
    affinityConfig(),
  ]);
  const visible = new Set(members.map((m) => m.id));
  return {
    available: rel.available,
    members: members.map(linkMember),
    bonds: rel.relations.filter((r) => visible.has(r.member_a) && visible.has(r.member_b)),
    affinities: computeAffinities(inputs, config),
    universes: universeGroups(inputs, config).map((g) => {
      const o = members.find((m) => m.id === g.members[0]);
      const logo = o ? seriesOrigin(o) : null;
      return { ...g, logo: logo ? { src: logo.src, w: logo.w, h: logo.h } : null };
    }),
    teams: tm.teams
      .map((t) => ({ id: t.id, name: t.name, sport: t.sport, color: t.color, members: [...new Set(t.slots.map((s) => s.memberId))].filter((id) => visible.has(id)) }))
      .filter((t) => t.members.length > 1),
    awards: sharedAwards(members),
  };
}

/** Bloc « Affinités et liens » d'une fiche : liens publiés, membres du même univers, affinités. */
export interface MemberLinksData {
  bonds: MemberRelation[];
  affinities: { other: number; reasons: Reason[] }[];
  universe: { label: string; works: string[]; members: number[]; logo: { src: string; w: number; h: number } | null } | null;
  people: LinkMember[];
}
export async function memberLinks(id: number, members: Member[]): Promise<MemberLinksData> {
  const me = members.find((m) => m.id === id);
  if (!me) return { bonds: [], affinities: [], universe: null, people: [] };
  const visible = new Set(members.map((m) => m.id));
  const [rel, inputs, { config }] = await Promise.all([
    listRelations(true).catch(() => ({ available: false, relations: [] as MemberRelation[] })),
    affinityInputs(members),
    affinityConfig(),
  ]);
  const bonds = rel.relations.filter((r) => (r.member_a === id || r.member_b === id) && visible.has(r.member_a) && visible.has(r.member_b));
  const affinities = affinitiesOf(id, computeAffinities(inputs, config)).slice(0, 8).map(({ other, reasons }) => ({ other, reasons }));
  const u = universeGroups(inputs, config).find((g) => g.members.includes(id));
  const origin = seriesOrigin(me);
  const universe = u ? { label: u.label, works: u.works, members: u.members.filter((x) => x !== id), logo: origin ? { src: origin.src, w: origin.w, h: origin.h } : null } : null;
  const ids = new Set<number>([id, ...bonds.flatMap((r) => [r.member_a, r.member_b]), ...affinities.map((x) => x.other), ...(universe?.members ?? [])]);
  return { bonds, affinities, universe, people: members.filter((m) => ids.has(m.id)).map(linkMember) };
}
