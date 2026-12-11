// Liens de la Guilde : types et calculs purs (navigateur et serveur).
// Trois familles séparées, jamais mélangées :
//   Kizuna : liens personnels saisis par l'admin, publiés avec l'accord des deux membres ;
//   Kyōmei : affinités culturelles (univers du personnage incarné, favoris, musiques ; lib/affinity.ts) ;
//   Nakama : vie de communauté (même équipe publiée, distinction partagée choisie à la main).
// Rien n'est déduit des biographies, du pays, du grade ou de la date d'arrivée.
import type { Member } from "../data/members";
import { objectPosition, workTitle } from "./member-extras";
import type { MemberRelation } from "./relations-logic";
import type { PairAffinity } from "./affinity";
import { rankAccents } from "../app/config/ranks";
import { portraitCharacter } from "./series-logo";

export interface LinkFace { src: string; pos: string }
export interface LinkMember { id: number; name: string; rank: string; accent: string; character: string | null; anime: LinkFace | null; real: LinkFace | null }
export interface TeamGroup { id: number; name: string; sport: string; color: string | null; members: number[] }
export interface SharedAward { title: string; year?: number; members: number[] }
export interface UniverseGroup { id: string; label: string; works: string[]; members: number[]; logo: { src: string; w: number; h: number } | null }
export interface LiensData {
  available: boolean;
  members: LinkMember[];
  bonds: MemberRelation[];
  affinities: PairAffinity[];
  /** Tous les univers présents (un membre ou plus), du plus représenté au moins représenté. */
  universes: UniverseGroup[];
  teams: TeamGroup[];
  awards: SharedAward[];
}

export function linkMember(m: Member): LinkMember {
  const x = m.extras ?? {};
  return {
    id: m.id, name: m.name, rank: m.rank, character: portraitCharacter(m),
    accent: x.card?.color ?? rankAccents[m.rank] ?? "#c9a84c",
    anime: m.animeChar ? { src: m.animeChar, pos: objectPosition(x.animeFocus, "50% 18%") } : null,
    real: m.photo ? { src: m.photo, pos: objectPosition(x.photoFocus, "50% 22%") } : null,
  };
}

export const worksOf = (m: Member) =>
  [...(m.extras?.favoriteAnime ?? []), ...(m.extras?.favoriteManga ?? [])].map((w) => ({ title: workTitle(w), raw: w }));

/** Distinctions collectives : membres choisis à la main dans l'admin (champ `with`), regroupées. */
export function sharedAwards(members: Member[]): SharedAward[] {
  const visible = new Set(members.map((m) => m.id));
  const byKey = new Map<string, SharedAward>();
  for (const m of members) for (const a of m.extras?.awards ?? []) {
    const others = (a.with ?? []).filter((id) => id !== m.id && visible.has(id));
    if (!others.length) continue;
    const key = `${a.title.trim().toLowerCase()}|${a.year ?? ""}`;
    const g = byKey.get(key) ?? { title: a.title, year: a.year, members: [] };
    for (const id of [m.id, ...others]) if (!g.members.includes(id)) g.members.push(id);
    byKey.set(key, g);
  }
  return [...byKey.values()].sort((a, b) => (b.year ?? 0) - (a.year ?? 0) || b.members.length - a.members.length);
}

