// Kizuna, Bonds Collection : liste unifiée des liens qui ont une carte. Module serveur.
// Cinq sources, jamais mélangées :
//   relation : lien personnel (table member_relations), publié avec l'accord des deux membres ;
//   groupe : lien personnel à plusieurs (saisi par l'admin), publié avec l'accord de chacun ;
//   distinction : récompense collective ou co-lauréats de l'archive des Awards ;
//   univers : membres qui incarnent un personnage du même univers ;
//   affinite : affinité culturelle calculée (jamais présentée comme une relation).
// Rien n'est créé automatiquement : les deux dernières sources sont des rapprochements visibles
// comme tels, et l'admin peut masquer leurs cartes.
import { unstable_cache } from "next/cache";
import type { Member } from "../../data/members";
import { readSetting, writeSetting } from "../site-settings";
import { listRelations } from "../relations";
import { KIND_INFO, roleOf, type MemberRelation } from "../relations-logic";
import { computeAffinities, universeGroups, REASON_LABEL } from "../affinity";
import { affinityConfig, affinityInputs } from "../affinity-server";
import { getArchive } from "../awards/archive-source";
import { primeArchive } from "../awards/archive-server";
import { sharedAwards } from "../liens-view";
import {
  BONDS_KEY, EMPTY_DOC, IDENTITY_INFO, KIND_IDENTITY, identityForLabel, parseBondsDoc, slugify,
  type Bond, type BondPerson, type BondsDoc,
} from "./model";
import { bondView, type BondView } from "./view";

export const BONDS_TAG = "kizuna-cards";

async function readDoc(): Promise<{ available: boolean; doc: BondsDoc; updatedAt: string | null }> {
  const s = await readSetting(BONDS_KEY);
  return { available: s.available, doc: s.value ? parseBondsDoc(s.value) : { ...EMPTY_DOC, designs: {}, groups: [], kinds: [] }, updatedAt: s.updatedAt };
}

const cachedDoc = unstable_cache(readDoc, ["kizuna-cards-v1"], { revalidate: 300, tags: [BONDS_TAG] });

/** Document des cartes (réglages, groupes, types personnalisés). Lecture en cache côté site. */
export async function readBondsDoc(fresh = false): Promise<{ available: boolean; doc: BondsDoc; updatedAt: string | null }> {
  try { return fresh ? await readDoc() : await cachedDoc(); }
  catch { return { available: false, doc: { ...EMPTY_DOC, designs: {}, groups: [], kinds: [] }, updatedAt: null }; }
}

/** Enregistre le document. Refuse si quelqu'un l'a modifié depuis la lecture (version = updatedAt). */
export async function writeBondsDoc(doc: BondsDoc, expected: string | null): Promise<{ ok: true; updatedAt: string | null } | { ok: false; error: string }> {
  const cur = await readSetting(BONDS_KEY);
  if (!cur.available) return { ok: false, error: "La table des réglages n'est pas disponible." };
  if ((cur.updatedAt ?? null) !== (expected ?? null)) return { ok: false, error: "Les cartes ont été modifiées entre-temps : recharge la page avant d'enregistrer." };
  await writeSetting(BONDS_KEY, doc as unknown as Record<string, unknown>);
  const after = await readSetting(BONDS_KEY);
  return { ok: true, updatedAt: after.updatedAt };
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

function relationBond(r: MemberRelation, byId: Map<number, Member>, doc: BondsDoc): Bond {
  const identity = r.kind === "autre" ? identityForLabel(r.custom_label, doc.kinds) : KIND_IDENTITY[r.kind];
  const person = (id: number): BondPerson => {
    const role = roleOf(r, id);
    return { id, name: byId.get(id)!.name, ...(role ? { role } : {}) };
  };
  return {
    id: `r-${r.id}`, source: "relation", personal: true, identity,
    kindLabel: r.kind === "autre" && r.custom_label ? r.custom_label : KIND_INFO[r.kind].label,
    name: r.name, description: r.description,
    people: [person(r.member_a), person(r.member_b)],
    directed: r.reciprocity === "a_vers_b",
    position: r.position,
  };
}

export interface ListOptions {
  /** Site public : relations et groupes publiés seulement, cartes masquées exclues. */
  publicOnly: boolean;
  /** Membres visibles (getPublicMembers). Un membre absent n'apparaît jamais avec son portrait. */
  members: Member[];
  /** Nombre maximal de cartes d'affinité (les plus fortes d'abord). */
  affinityLimit?: number;
}

export interface BondsList {
  available: boolean; bonds: Bond[]; doc: BondsDoc; updatedAt: string | null;
  /** Univers du personnage incarné par chaque membre visible (filtre de la galerie). */
  universeOf: Record<number, string>;
}

export async function listBonds(o: ListOptions): Promise<BondsList> {
  const byId = new Map(o.members.map((m) => [m.id, m]));
  const visible = (id: number | undefined) => id != null && byId.has(id);
  const [rel, docR, inputs, cfg] = await Promise.all([
    listRelations(o.publicOnly).catch(() => ({ available: false, relations: [] as MemberRelation[] })),
    readBondsDoc(!o.publicOnly),
    affinityInputs(o.members),
    affinityConfig(),
    primeArchive(),
  ]);
  const doc = docR.doc;
  const bonds: Bond[] = [];

  // 1. Liens personnels (paires). Un membre masqué retire la carte entière.
  for (const r of rel.relations) {
    if (!visible(r.member_a) || !visible(r.member_b)) continue;
    if (r.status === "archived" && o.publicOnly) continue;
    bonds.push(relationBond(r, byId, doc));
  }

  // 2. Groupes personnels (trio, fratrie, famille, équipe).
  for (const g of doc.groups) {
    if (o.publicOnly && g.status !== "published") continue;
    if (g.status === "archived" && o.publicOnly) continue;
    const people = g.members.filter(visible).map((id) => ({ id, name: byId.get(id)!.name }));
    // Un membre masqué depuis : la carte publique disparaît plutôt que d'exposer un groupe incomplet.
    if (o.publicOnly && people.length !== g.members.length) continue;
    if (people.length < 2) continue;
    const kind = g.kind ? doc.kinds.find((k) => k.id === g.kind) : undefined;
    bonds.push({
      id: `g-${g.id}`, source: "groupe", personal: true, identity: g.identity,
      kindLabel: g.label ?? kind?.label ?? IDENTITY_INFO[g.identity].fr,
      name: g.name, description: g.description ?? null, people, position: g.position,
    });
  }

  // 3. Distinctions partagées : archive officielle des Awards (collectif, co-lauréats).
  const seenAwards = new Set<string>();
  // Intitulé sans année finale (« Duo de l'année 2025 » saisi sur une fiche = catégorie + année).
  const bare = (t: string) => norm(t).replace(/\s+(19|20)\d\d$/, "");
  for (const e of getArchive()) {
    if ((e.kind !== "collectif" && e.kind !== "co-laureats") || (e.laureates?.length ?? 0) < 2) continue;
    const people: BondPerson[] = e.laureates!.map((l) => (visible(l.id) ? { id: l.id!, name: byId.get(l.id!)!.name } : { name: l.name }));
    seenAwards.add(`${bare(e.category)}|${e.year}`);
    bonds.push({
      id: `a-${slugify(e.id)}`, source: "distinction", personal: false, identity: "glory",
      kindLabel: `${e.category} ${e.year}`, name: null, description: null, people,
      award: { category: e.category, year: e.year, kind: e.kind },
      position: 500,
    });
  }
  // Distinctions partagées saisies sur les fiches (champ « avec »), absentes de l'archive.
  for (const a of sharedAwards(o.members)) {
    if (!a.year || seenAwards.has(`${bare(a.title)}|${a.year}`)) continue;
    const people = a.members.filter(visible).map((id) => ({ id, name: byId.get(id)!.name }));
    if (people.length < 2) continue;
    bonds.push({
      id: `a-x-${slugify(`${a.title}-${a.year}`)}`.slice(0, 62), source: "distinction", personal: false, identity: "glory",
      kindLabel: new RegExp(`${a.year}\\s*$`).test(a.title) ? a.title : `${a.title} ${a.year}`, name: null, description: null, people,
      award: { category: a.title.replace(new RegExp(`\\s*${a.year}\\s*$`), ""), year: a.year, kind: "collectif" }, position: 510,
    });
  }

  // 4. Univers communs (au moins deux membres).
  const sameUniverse = new Set<string>();
  for (const u of universeGroups(inputs, cfg.config, 2)) {
    for (const a of u.members) for (const b of u.members) if (a < b) sameUniverse.add(`${a}-${b}`);
    const people = u.members.filter(visible).map((id) => ({ id, name: byId.get(id)!.name }));
    if (people.length < 2) continue;
    bonds.push({
      id: `u-${u.id}`.toLowerCase(), source: "univers", personal: false, identity: "universe",
      kindLabel: "Univers commun", name: u.label, description: null, people,
      shared: { label: u.label, works: u.works }, position: 600,
    });
  }

  // 5. Affinités culturelles (calculées, jamais une relation).
  const aff = computeAffinities(inputs, cfg.config).sort((x, y) => y.score - x.score).slice(0, o.affinityLimit ?? 24);
  for (const p of aff) {
    if (!visible(p.a) || !visible(p.b)) continue;
    const [a, b] = p.a < p.b ? [p.a, p.b] : [p.b, p.a];
    // Même univers : la carte « Same Universe » le dit déjà.
    if (sameUniverse.has(`${a}-${b}`)) continue;
    // La distinction partagée a déjà sa carte « Shared Glory » : elle ne fait pas une affinité.
    const reasons = p.reasons.filter((r) => r.kind !== "distinction");
    if (!reasons.length) continue;
    const works = [...new Set(reasons.map((r) => r.text))].slice(0, 4);
    bonds.push({
      id: `k-${a}-${b}`, source: "affinite", personal: false, identity: "resonance",
      kindLabel: "Affinité culturelle", name: null, description: null,
      people: [{ id: a, name: byId.get(a)!.name }, { id: b, name: byId.get(b)!.name }],
      shared: { label: reasons.map((r) => REASON_LABEL[r.kind]).filter((v, i, l) => l.indexOf(v) === i).join(", "), works },
      position: 700,
    });
  }

  const out = o.publicOnly ? bonds.filter((b) => b.personal || !doc.designs[b.id]?.hidden) : bonds;
  out.sort((x, y) => x.position - y.position);
  const universeOf: Record<number, string> = {};
  for (const u of universeGroups(inputs, cfg.config, 1)) for (const id of u.members) if (visible(id)) universeOf[id] = u.label;
  return { available: rel.available || docR.available, bonds: out, doc, updatedAt: docR.updatedAt, universeOf };
}

/** Une carte. Côté public : introuvable si non publiée, masquée ou si un membre est masqué. */
export async function getBond(id: string, o: ListOptions): Promise<{ bond: Bond; list: BondsList } | null> {
  // Une affinité hors du classement reste accessible si elle existe vraiment.
  const list = await listBonds({ ...o, affinityLimit: id.startsWith("k-") ? 2000 : o.affinityLimit });
  const bond = list.bonds.find((b) => b.id === id);
  return bond ? { bond, list } : null;
}

/** Vues publiques de toutes les cartes (galerie /liens, fiches). */
export async function publicBondViews(members: Member[]): Promise<BondView[]> {
  const list = await listBonds({ publicOnly: true, members });
  const vm = new Map(members.map((m) => [m.id, { id: m.id, anime: !!m.animeChar, real: !!m.photo, universe: list.universeOf[m.id] ?? null }]));
  return list.bonds.map((b) => bondView(b, list.doc.designs[b.id], vm));
}

/** Cartes d'un membre (fiche) : ses liens, groupes, distinctions partagées et univers. */
export function bondsOf(memberId: number, bonds: Bond[]): Bond[] {
  return bonds.filter((b) => b.people.some((p) => p.id === memberId));
}

export function bondViewsOf(memberId: number, views: BondView[]): BondView[] {
  return views.filter((b) => b.people.some((p) => p.id === memberId));
}
