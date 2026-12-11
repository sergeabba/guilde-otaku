// Liens de la Guilde : données de la page /liens et du bloc « Ses liens » des fiches. Module serveur.
import type { Member } from "../data/members";
import { listRelations } from "./relations";
import type { MemberRelation } from "./relations-logic";
import { affinitiesOf, computeAffinities, reasonsBetween, universeGroups, type Reason } from "./affinity";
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
    universes: universeGroups(inputs, config, 1).map((g) => {
      const logo = g.members.map((id) => members.find((m) => m.id === id)).map((m) => (m ? seriesOrigin(m) : null)).find(Boolean) ?? null;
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
  /** Univers du personnage incarné : les autres membres, chacun avec toutes ses raisons communes. */
  universe: { id: string; label: string; works: string[]; members: { id: number; reasons: Reason[] }[]; logo: { src: string; w: number; h: number } | null } | null;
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
  const u = universeGroups(inputs, config).find((g) => g.members.includes(id));
  const origin = seriesOrigin(me);
  const meIn = inputs.find((x) => x.id === id);
  const universe = u && meIn ? {
    id: u.id, label: u.label, works: u.works,
    members: u.members.filter((x) => x !== id).map((x) => {
      const other = inputs.find((i) => i.id === x);
      return { id: x, reasons: other ? reasonsBetween(meIn, other, config) : [] };
    }),
    logo: origin ? { src: origin.src, w: origin.w, h: origin.h } : null,
  } : null;
  // Les membres du même univers ont déjà leur carte : la liste d'affinités montre les autres.
  const inUniverse = new Set(universe?.members.map((x) => x.id) ?? []);
  const affinities = affinitiesOf(id, computeAffinities(inputs, config)).filter((x) => !inUniverse.has(x.other)).slice(0, 8).map(({ other, reasons }) => ({ other, reasons }));
  const ids = new Set<number>([id, ...bonds.flatMap((r) => [r.member_a, r.member_b]), ...affinities.map((x) => x.other), ...inUniverse]);
  return { bonds, affinities, universe, people: members.filter((m) => ids.has(m.id)).map(linkMember) };
}
