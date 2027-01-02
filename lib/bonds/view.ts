// Kizuna, Bonds Collection : vue publique d'une carte (navigateur et serveur, sans dépendance serveur).
// Ce que le site montre d'une carte : jamais les réglages bruts de l'admin, seulement le résultat.
import type { MemberTrack } from "../member-extras";
import {
  IDENTITY_INFO, SOURCE_LABEL, bondTitle, compositionsFor, nativeFormat, orderedPeople, resolveBondDesign, seedOf,
  type Bond, type BondComposition, type BondDesign, type BondFace, type BondFormat, type BondIdentity, type BondSource,
} from "./model";
import { RENDER_REV } from "../export-options";

export interface BondViewPerson { id?: number; name: string; role?: string; anime: boolean; real: boolean }

export interface BondView {
  id: string;
  source: BondSource;
  sourceLabel: string;
  personal: boolean;
  identity: BondIdentity;
  /** Nom de l'identité (« Eternal Rival ») et libellé français. */
  identityName: string;
  identityFr: string;
  color: string;
  kindLabel: string;
  title: string;
  people: BondViewPerson[];
  composition: BondComposition;
  compositions: BondComposition[];
  native: Exclude<BondFormat, "native">;
  /** Portraits choisis par l'admin (sinon anime). */
  faces: Record<string, BondFace>;
  /** Univers liés : univers commun, univers des membres. */
  universes: string[];
  award?: { category: string; year: number };
  /** Thème musical choisi par l'admin. Absent : aucune musique. */
  music?: MemberTrack;
  /** Change quand la carte change : rafraîchit les aperçus mis en cache. */
  v: string;
}

export interface ViewMember { id: number; anime: boolean; real: boolean; universe?: string | null }

export function bondView(b: Bond, design: BondDesign | undefined, members: Map<number, ViewMember>): BondView {
  const people = orderedPeople(b, design);
  const uni = people.map((p) => (p.id != null ? members.get(p.id)?.universe ?? null : null));
  const { identity, composition } = resolveBondDesign(b, design, uni);
  const info = IDENTITY_INFO[identity];
  const universes = [...new Set([b.source === "univers" ? b.shared?.label : null, ...uni].filter((x): x is string => !!x))];
  const v = seedOf(JSON.stringify([design ?? null, people.map((p) => p.name), b.kindLabel, b.name])).toString(36);
  return {
    id: b.id, source: b.source, sourceLabel: SOURCE_LABEL[b.source], personal: b.personal,
    identity, identityName: info.name, identityFr: info.fr, color: design?.primary ?? info.color,
    kindLabel: b.kindLabel, title: bondTitle(b, design),
    people: people.map((p) => {
      const m = p.id != null ? members.get(p.id) : undefined;
      return { id: p.id, name: p.name, role: p.role, anime: !!m?.anime, real: !!m?.real };
    }),
    composition, compositions: compositionsFor(people.length, { identity, illustration: !!design?.illustration }), native: nativeFormat(composition, people.length),
    faces: { ...(design?.faces ?? {}) }, universes,
    award: b.award ? { category: b.award.category, year: b.award.year } : undefined,
    music: design?.music, v,
  };
}

/** Adresse d'une carte publique (aperçu léger ou fichier final). */
export function bondCardUrl(v: Pick<BondView, "id" | "v">, q: Record<string, string | undefined> = {}): string {
  const p = new URLSearchParams({ id: v.id, v: v.v, r: RENDER_REV });
  for (const [k, val] of Object.entries(q)) if (val) p.set(k, val);
  return `/api/card/bond?${p.toString()}`;
}
