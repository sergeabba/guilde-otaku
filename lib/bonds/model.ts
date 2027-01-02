// Kizuna, Bonds Collection : cartes de relations (module pur, navigateur et serveur).
//
// Une carte de relation illustre un lien qui EXISTE déjà dans la Guilde. Cinq sources, jamais
// mélangées et jamais créées automatiquement comme relation personnelle :
//   r-<id>        lien personnel (table member_relations, saisi et publié par l'admin avec accord)
//   g-<slug>      groupe à plusieurs membres (trio, fratrie, famille, équipe), saisi par l'admin,
//                 publié seulement quand chaque membre a donné son accord
//   a-<entrée>    distinction collective ou co-lauréats des archives officielles des Awards
//   u-<univers>   membres qui incarnent un personnage du même univers (calculé, pas une relation)
//   k-<a>-<b>     affinité culturelle (favoris réellement partagés, calculée, pas une relation)
// Les réglages graphiques (composition, portraits, couleurs, textes, musique) sont rangés à part,
// dans site_settings (clé « kizuna-cards ») : les modifier ne change jamais la relation.
import { hasJapanese, parseTrack, type MemberTrack } from "../member-extras";
import {
  EFFECTS as CARD_EFFECTS_LIST, CARD_FONTS as CARD_FONT_LIST, ORNAMENTS as CARD_ORNAMENTS_LIST, CARD_TEXTURES as CARD_TEXTURES_LIST,
  type CardEffect, type CardFont, type CardOrnament, type CardTexture,
} from "../card/design";
import type { RelationKind } from "../relations-logic";

export const BONDS_KEY = "kizuna-cards";

/* ------------------------------------------------------------------ Identités artistiques */

export const BOND_IDENTITIES = [
  "eternal", "brotherhood", "sisterhood", "nakama", "bestfriends", "rivals", "impact", "legacy",
  "family", "synergy", "united", "guardian", "resonance", "universe", "glory", "custom",
] as const;
export type BondIdentity = (typeof BOND_IDENTITIES)[number];

/** Nom de collection (affiché sur la carte) et type de lien en français. */
export const IDENTITY_INFO: Record<BondIdentity, { name: string; fr: string; color: string; personal: boolean }> = {
  eternal: { name: "Eternal Bond", fr: "Couple", color: "#d4577a", personal: true },
  brotherhood: { name: "Brotherhood", fr: "Fraternité", color: "#c9783b", personal: true },
  sisterhood: { name: "Sisterhood", fr: "Sororité", color: "#b45fc4", personal: true },
  nakama: { name: "Nakama", fr: "Amitié", color: "#e9a23b", personal: true },
  bestfriends: { name: "Best Friends", fr: "Meilleurs amis", color: "#f0c24b", personal: true },
  rivals: { name: "Eternal Rivals", fr: "Rivalité", color: "#d7332b", personal: true },
  impact: { name: "Double Impact", fr: "Duo", color: "#3b8fe0", personal: true },
  legacy: { name: "Legacy", fr: "Mentor et disciple", color: "#8a6bd8", personal: true },
  family: { name: "Family Bonds", fr: "Famille", color: "#d98a4e", personal: true },
  synergy: { name: "Perfect Synergy", fr: "Partenaires", color: "#2fa58c", personal: true },
  united: { name: "United Force", fr: "Équipe", color: "#4d7dff", personal: true },
  guardian: { name: "Guardian Bond", fr: "Protecteur et protégé", color: "#5aa0a8", personal: true },
  resonance: { name: "Resonance", fr: "Affinité culturelle", color: "#4d9dff", personal: false },
  universe: { name: "Same Universe", fr: "Univers commun", color: "#ff7a3d", personal: false },
  glory: { name: "Shared Glory", fr: "Distinction collective", color: "#c9a84c", personal: false },
  custom: { name: "Custom Bond", fr: "Lien personnalisé", color: "#9a9184", personal: true },
};

/** Identité par défaut de chaque type de la table member_relations. */
export const KIND_IDENTITY: Record<RelationKind, BondIdentity> = {
  couple: "eternal", fraternite: "brotherhood", amitie: "nakama", "meilleurs-amis": "bestfriends",
  rivalite: "rivals", duo: "impact", mentor: "legacy", partenaires: "synergy", autre: "custom",
};

/** Mots-clés d'un type personnalisé (« autre ») qui désignent déjà une identité connue. */
const LABEL_HINTS: [RegExp, BondIdentity][] = [
  [/soror|s(œ|oe)urs?\b/i, "sisterhood"], [/famil/i, "family"], [/[ée]quipe|team|squad/i, "united"],
  [/protect|gardien|guardian/i, "guardian"], [/fr[èe]res?|fratri/i, "brotherhood"], [/rival/i, "rivals"],
];

export function identityForLabel(label: string | null | undefined, kinds: CustomKind[] = []): BondIdentity {
  const t = (label ?? "").trim();
  if (!t) return "custom";
  const k = kinds.find((x) => x.label.toLowerCase() === t.toLowerCase());
  if (k) return k.identity;
  return LABEL_HINTS.find(([re]) => re.test(t))?.[1] ?? "custom";
}

/* ------------------------------------------------------------------ Compositions */

export const BOND_COMPOSITIONS = [
  "cote", "face", "miroir", "diagonale", "superposes", "crossover", "manga", "cinema", "artbook", "collector", "groupe", "animereel",
  // Styles de couple (réservés au lien « Couple »).
  "love-eternal", "love-story", "love-thread", "love-cinema", "love-manga", "love-worlds", "love-royal", "love-everyday",
  // Illustration commune importée par l'admin.
  "illustration",
] as const;
export type BondComposition = (typeof BOND_COMPOSITIONS)[number];
export const COMPOSITION_INFO: Record<BondComposition, { label: string; min: number; max: number; couple?: true; illustration?: true }> = {
  cote: { label: "Côte à côte", min: 2, max: 4 },
  face: { label: "Face-à-face", min: 2, max: 2 },
  miroir: { label: "Composition miroir", min: 2, max: 2 },
  diagonale: { label: "Séparation diagonale", min: 2, max: 2 },
  superposes: { label: "Portraits superposés", min: 2, max: 3 },
  crossover: { label: "Crossover", min: 2, max: 2 },
  manga: { label: "Couverture de manga", min: 2, max: 4 },
  cinema: { label: "Affiche cinématographique", min: 2, max: 6 },
  artbook: { label: "Double page d'artbook", min: 2, max: 2 },
  collector: { label: "Carte collector", min: 2, max: 3 },
  groupe: { label: "Composition de groupe", min: 2, max: 16 },
  animereel: { label: "Anime et réel", min: 2, max: 2 },
  "love-eternal": { label: "Eternal Love", min: 2, max: 2, couple: true },
  "love-story": { label: "Love Story", min: 2, max: 2, couple: true },
  "love-thread": { label: "Red String of Fate", min: 2, max: 2, couple: true },
  "love-cinema": { label: "Cinematic Romance", min: 2, max: 2, couple: true },
  "love-manga": { label: "Manga Romance", min: 2, max: 2, couple: true },
  "love-worlds": { label: "Two Worlds, One Heart", min: 2, max: 2, couple: true },
  "love-royal": { label: "Royal Couple", min: 2, max: 2, couple: true },
  "love-everyday": { label: "Everyday Love", min: 2, max: 2, couple: true },
  illustration: { label: "Illustration commune", min: 2, max: 16, illustration: true },
};

export const COUPLE_COMPOSITIONS = BOND_COMPOSITIONS.filter((c) => COMPOSITION_INFO[c].couple);

/**
 * Compositions proposées : selon le nombre de membres, le type de lien (les styles de couple
 * restent réservés aux couples) et la présence d'une illustration commune.
 */
export function compositionsFor(count: number, opts: { identity?: BondIdentity; illustration?: boolean } = {}): BondComposition[] {
  return BOND_COMPOSITIONS.filter((c) => {
    const i = COMPOSITION_INFO[c];
    return count >= i.min && count <= i.max && (!i.couple || opts.identity === "eternal") && (!i.illustration || !!opts.illustration);
  });
}

/**
 * Composition par défaut : l'identité propose, le nombre de membres décide, et un crossover
 * s'impose quand deux membres viennent d'univers différents (seulement s'ils sont renseignés).
 * Deux liens du même type ne tombent pas forcément sur la même composition : le choix varie
 * avec l'identifiant de la relation parmi les compositions qui conviennent à l'identité.
 */
export function defaultComposition(identity: BondIdentity, count: number, seed: number, universes: (string | null)[] = []): BondComposition {
  if (count > 4) return "groupe";
  if (count >= 3) return (["groupe", "cinema", "manga", "collector"] as const).filter((c) => count <= COMPOSITION_INFO[c].max)[seed % (count <= 3 ? 4 : 3)] ?? "groupe";
  const crossover = universes.length === 2 && universes[0] && universes[1] && norm(universes[0]) !== norm(universes[1]);
  const pool: Record<BondIdentity, BondComposition[]> = {
    eternal: [...COUPLE_COMPOSITIONS],
    brotherhood: ["cote", "manga", "diagonale", "cinema"],
    sisterhood: ["miroir", "cote", "collector", "artbook"],
    nakama: ["cote", "manga", "collector", "face"],
    bestfriends: ["manga", "cote", "superposes", "collector"],
    rivals: ["diagonale", "face", "crossover", "manga"],
    impact: ["face", "diagonale", "collector", "cote"],
    legacy: ["superposes", "artbook", "cinema", "miroir"],
    family: ["cote", "superposes", "cinema", "artbook"],
    synergy: ["collector", "cote", "face", "diagonale"],
    united: ["cote", "manga", "cinema", "collector"],
    guardian: ["superposes", "miroir", "cinema", "cote"],
    resonance: ["crossover", "cote", "artbook", "miroir"],
    universe: ["cote", "manga", "collector", "cinema"],
    glory: ["collector", "miroir", "superposes", "cinema"],
    custom: ["cote", "collector", "miroir", "cinema"],
  };
  const list = pool[identity];
  // Univers différents : le crossover s'impose pour les liens de confrontation ou de résonance,
  // et parfois (une relation sur trois) pour les autres, jamais pour une distinction ou une transmission.
  if (crossover && identity !== "glory" && identity !== "legacy" && identity !== "eternal" && (identity === "resonance" || identity === "rivals" || seed % 3 === 0)) return "crossover";
  return list[seed % list.length];
}

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/* ------------------------------------------------------------------ Réglages enregistrés */

export const BOND_FACES = ["anime", "real", "both"] as const;
export type BondFace = (typeof BOND_FACES)[number];
export const BOND_FACE_LABEL: Record<BondFace, string> = { anime: "Anime", real: "Réel", both: "Anime et réel" };

export const BOND_BACKGROUNDS = ["auto", "fusion", "partage", "rayonnant", "uni", "papier"] as const;
export type BondBackground = (typeof BOND_BACKGROUNDS)[number];
export const BOND_BACKGROUND_LABEL: Record<BondBackground, string> = {
  auto: "Selon l'identité", fusion: "Fondu des deux palettes", partage: "Partagé", rayonnant: "Rayonnant", uni: "Uni", papier: "Papier",
};

export const BOND_SHOW_KEYS = ["names", "numbers", "characters", "universes", "emblems", "kind", "title", "quote", "description", "date", "award", "logo"] as const;
export type BondShowKey = (typeof BOND_SHOW_KEYS)[number];
export const BOND_SHOW_LABEL: Record<BondShowKey, string> = {
  names: "Noms", numbers: "Numéros", characters: "Personnages incarnés", universes: "Univers", emblems: "Emblèmes de grade",
  kind: "Type de lien", title: "Nom du lien", quote: "Citation", description: "Description", date: "Date du lien", award: "Distinction", logo: "Logo Guilde Otaku",
};
export const DEFAULT_BOND_SHOW: Record<BondShowKey, boolean> = {
  names: true, numbers: true, characters: true, universes: true, emblems: true, kind: true, title: true,
  quote: true, description: false, date: true, award: true, logo: true,
};

export interface FaceFocus { x: number; y: number; zoom: number }

export interface BondDesign {
  identity?: BondIdentity;
  composition?: BondComposition;
  /** Titre affiché (sinon : nom du lien, puis noms des membres). */
  title?: string;
  subtitle?: string;
  quote?: string;
  /** Qui parle dans la citation (facultatif, jamais deviné). */
  quoteBy?: string;
  description?: string;
  /** Date de création du lien, telle que donnée par l'admin (AAAA, AAAA-MM ou AAAA-MM-JJ). */
  since?: string;
  /** Portrait de chaque membre (clé = identifiant du membre). */
  faces?: Record<string, BondFace>;
  /** Cadrage individuel (pourcentages) et zoom de chaque membre. */
  focus?: Record<string, FaceFocus>;
  /** Ordre d'affichage des membres (identifiants), sinon celui de la relation. */
  order?: number[];
  primary?: string;
  secondary?: string;
  bgColor?: string;
  background?: BondBackground;
  texture?: CardTexture;
  effect?: CardEffect;
  ornament?: CardOrnament;
  titleFont?: CardFont;
  nameFont?: CardFont;
  /** Illustration commune (https:// ou chemin du site). */
  illustration?: string;
  /** Logo ou emblème spécifique (https:// ou chemin du site). */
  emblem?: string;
  show?: Partial<Record<BondShowKey, boolean>>;
  /** Thème musical choisi par l'admin (jamais choisi automatiquement). */
  music?: MemberTrack;
  /** Cartes non personnelles (distinction, univers, affinité) : masquées du site si « hidden ». */
  hidden?: boolean;
  updatedAt?: string;
}

export interface CustomKind { id: string; label: string; identity: BondIdentity }

export type GroupStatus = "draft" | "published" | "archived";
export interface GroupBond {
  id: string;
  identity: BondIdentity;
  /** Type personnalisé (CustomKind.id), facultatif. */
  kind?: string;
  /** Intitulé du type (« Trio », « Fratrie Diallo »…), sinon celui de l'identité. */
  label?: string;
  name: string;
  description?: string;
  members: number[];
  /** Membres qui ont donné leur accord (cochés par l'admin après leur avoir demandé). */
  consent: number[];
  status: GroupStatus;
  position: number;
}

export interface BondsDoc { designs: Record<string, BondDesign>; groups: GroupBond[]; kinds: CustomKind[] }
export const EMPTY_DOC: BondsDoc = { designs: {}, groups: [], kinds: [] };

const HEX = /^#[0-9a-f]{6}$/i;
const ASSET = /^(https:\/\/|\/)[^\s"'<>]{1,400}$/;
const SLUG = /^[a-z0-9][a-z0-9-]{0,39}$/;
const BOND_ID = /^(r-\d{1,9}|g-[a-z0-9][a-z0-9-]{0,39}|a-[a-z0-9][a-z0-9-]{0,59}|u-[a-z]:[a-z0-9][a-z0-9:._-]{0,79}|k-\d{1,9}-\d{1,9})$/i;
export const isBondId = (s: unknown): s is string => typeof s === "string" && BOND_ID.test(s);

const CTRL = /[\u0000-\u001f\u007f]/g;
function txt(v: unknown, max: number): string | undefined {
  if (typeof v !== "string") return undefined;
  const t = v.replace(CTRL, " ").replace(/\s+/g, " ").trim();
  if (!t || hasJapanese(t)) return undefined;
  return t.slice(0, max);
}
const pick = <T extends string>(list: readonly T[], v: unknown): T | undefined => (list.includes(v as T) ? (v as T) : undefined);
const num = (v: unknown, lo: number, hi: number): number | undefined => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : undefined;
};
const SINCE = /^(19[5-9]\d|20\d\d)(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$/;

/** Valide des réglages venus de l'admin : toute valeur inconnue est ignorée, jamais devinée. */
export function parseBondDesign(v: unknown): BondDesign | undefined {
  if (!v || typeof v !== "object" || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  const d: BondDesign = {};
  const id = pick(BOND_IDENTITIES, o.identity); if (id) d.identity = id;
  const c = pick(BOND_COMPOSITIONS, o.composition); if (c) d.composition = c;
  for (const [k, max] of [["title", 70], ["subtitle", 80], ["quote", 220], ["quoteBy", 60], ["description", 600]] as const) {
    const t = txt(o[k], max); if (t) d[k] = t;
  }
  if (typeof o.since === "string" && SINCE.test(o.since.trim())) d.since = o.since.trim();
  if (o.faces && typeof o.faces === "object") {
    const f: Record<string, BondFace> = {};
    for (const [k, val] of Object.entries(o.faces as Record<string, unknown>).slice(0, 16)) {
      const face = pick(BOND_FACES, val);
      if (/^\d{1,9}$/.test(k) && face) f[k] = face;
    }
    if (Object.keys(f).length) d.faces = f;
  }
  if (o.focus && typeof o.focus === "object") {
    const f: Record<string, FaceFocus> = {};
    for (const [k, val] of Object.entries(o.focus as Record<string, unknown>).slice(0, 16)) {
      if (!/^\d{1,9}$/.test(k) || !val || typeof val !== "object") continue;
      const x = num((val as FaceFocus).x, 0, 100), y = num((val as FaceFocus).y, 0, 100), z = num((val as FaceFocus).zoom, 1, 2.5);
      if (x !== undefined && y !== undefined) f[k] = { x: Math.round(x), y: Math.round(y), zoom: Math.round((z ?? 1) * 100) / 100 };
    }
    if (Object.keys(f).length) d.focus = f;
  }
  if (Array.isArray(o.order)) {
    const ord = [...new Set(o.order.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 16);
    if (ord.length) d.order = ord;
  }
  for (const k of ["primary", "secondary", "bgColor"] as const) if (typeof o[k] === "string" && HEX.test(o[k] as string)) d[k] = (o[k] as string).toLowerCase();
  const bg = pick(BOND_BACKGROUNDS, o.background); if (bg) d.background = bg;
  const tex = pick(CARD_TEXTURES_LIST, o.texture); if (tex) d.texture = tex;
  const eff = pick(CARD_EFFECTS_LIST, o.effect); if (eff) d.effect = eff;
  const orn = pick(CARD_ORNAMENTS_LIST, o.ornament); if (orn) d.ornament = orn;
  const tf = pick(CARD_FONT_LIST, o.titleFont); if (tf) d.titleFont = tf;
  const nf = pick(CARD_FONT_LIST, o.nameFont); if (nf) d.nameFont = nf;
  for (const k of ["illustration", "emblem"] as const) if (typeof o[k] === "string" && ASSET.test((o[k] as string).trim())) d[k] = (o[k] as string).trim();
  if (o.show && typeof o.show === "object") {
    const s: Partial<Record<BondShowKey, boolean>> = {};
    for (const k of BOND_SHOW_KEYS) if (typeof (o.show as Record<string, unknown>)[k] === "boolean") s[k] = (o.show as Record<string, boolean>)[k];
    if (Object.keys(s).length) d.show = s;
  }
  const track = o.music ? parseTrack(o.music) : undefined; if (track) d.music = track;
  if (o.hidden === true) d.hidden = true;
  if (typeof o.updatedAt === "string" && !Number.isNaN(Date.parse(o.updatedAt))) d.updatedAt = o.updatedAt;
  return d;
}

export function parseCustomKind(v: unknown): CustomKind | undefined {
  if (!v || typeof v !== "object") return undefined;
  const o = v as Record<string, unknown>;
  const label = txt(o.label, 40);
  const identity = pick(BOND_IDENTITIES, o.identity) ?? "custom";
  if (!label || label.length < 2) return undefined;
  const id = typeof o.id === "string" && SLUG.test(o.id) ? o.id : slugify(label);
  return id ? { id, label, identity } : undefined;
}

export function slugify(s: string): string {
  return norm(s).replace(/\s+/g, "-").slice(0, 40).replace(/-+$/, "");
}

export interface GroupParse { group?: GroupBond; error?: string }

/** Valide un groupe saisi par l'admin. Publication impossible sans l'accord de chaque membre. */
export function parseGroup(v: unknown, knownIds: Set<number>): GroupParse {
  if (!v || typeof v !== "object") return { error: "Groupe invalide." };
  const o = v as Record<string, unknown>;
  const name = txt(o.name, 60);
  if (!name) return { error: "Donne un nom au groupe." };
  const raw = [...new Set((Array.isArray(o.members) ? o.members : []).map(Number))];
  const members = raw.filter((n) => knownIds.has(n));
  if (members.length < 2) return { error: "Un groupe réunit au moins deux membres de la Guilde." };
  if (members.length > 16) return { error: "Seize membres au plus par groupe." };
  const consent = [...new Set((Array.isArray(o.consent) ? o.consent : []).map(Number))].filter((n) => members.includes(n));
  let status = pick(["draft", "published", "archived"] as const, o.status) ?? "draft";
  // Un membre retiré ou masqué depuis : le groupe repasse en brouillon (jamais publié incomplet).
  if (status === "published" && members.length !== raw.length) status = "draft";
  if (status === "published" && consent.length !== members.length) return { error: "Pour publier, coche l'accord de chaque membre du groupe (demande-leur d'abord)." };
  const identity = pick(BOND_IDENTITIES, o.identity) ?? "custom";
  if (!IDENTITY_INFO[identity].personal) return { error: "Un groupe est un lien personnel : choisis un type de lien personnel." };
  const id = typeof o.id === "string" && SLUG.test(o.id) ? o.id : slugify(name);
  if (!id) return { error: "Nom de groupe invalide." };
  const g: GroupBond = { id, identity, name, members, consent, status, position: Math.round(num(o.position, 0, 999) ?? 0) };
  const kind = typeof o.kind === "string" && SLUG.test(o.kind) ? o.kind : undefined; if (kind) g.kind = kind;
  const label = txt(o.label, 40); if (label) g.label = label;
  const desc = txt(o.description, 600); if (desc) g.description = desc;
  return { group: g };
}

/** Document enregistré : ce qui est illisible est écarté (et l'écran d'admin le signale). */
export function parseBondsDoc(v: unknown, knownIds?: Set<number>): BondsDoc {
  if (!v || typeof v !== "object") return { ...EMPTY_DOC, designs: {}, groups: [], kinds: [] };
  const o = v as Record<string, unknown>;
  const designs: Record<string, BondDesign> = {};
  if (o.designs && typeof o.designs === "object") for (const [k, val] of Object.entries(o.designs as Record<string, unknown>)) {
    if (!isBondId(k)) continue;
    const d = parseBondDesign(val); if (d) designs[k] = d;
  }
  const kinds: CustomKind[] = [];
  for (const k of Array.isArray(o.kinds) ? o.kinds.slice(0, 60) : []) { const x = parseCustomKind(k); if (x && !kinds.some((y) => y.id === x.id)) kinds.push(x); }
  const groups: GroupBond[] = [];
  const ids = knownIds ?? new Set((Array.isArray(o.groups) ? o.groups : []).flatMap((g) => (g && typeof g === "object" && Array.isArray((g as GroupBond).members) ? (g as GroupBond).members.map(Number) : [])));
  for (const g of Array.isArray(o.groups) ? o.groups.slice(0, 120) : []) {
    const r = parseGroup(g, ids);
    // Un groupe publié dont un membre a disparu retombe en brouillon (jamais publié sans accord).
    if (!r.group && g && typeof g === "object" && (g as GroupBond).status === "published") {
      const r2 = parseGroup({ ...(g as object), status: "draft" }, ids);
      if (r2.group && !groups.some((y) => y.id === r2.group!.id)) groups.push(r2.group);
      continue;
    }
    if (r.group && !groups.some((y) => y.id === r.group!.id)) groups.push(r.group);
  }
  return { designs, groups, kinds };
}

/* ------------------------------------------------------------------ Liens unifiés */

export type BondSource = "relation" | "groupe" | "distinction" | "univers" | "affinite";
export const SOURCE_LABEL: Record<BondSource, string> = {
  relation: "Lien personnel", groupe: "Groupe", distinction: "Distinction collective", univers: "Univers commun", affinite: "Affinité culturelle",
};

export interface BondPerson {
  /** Fiche publique (absent : personne citée par son nom, sans portrait inventé). */
  id?: number;
  name: string;
  /** Rôle dans un lien orienté (« Mentor », « Disciple »). */
  role?: string;
}

export interface Bond {
  id: string;
  source: BondSource;
  /** Relation personnelle confirmée (lien ou groupe) ; faux pour distinctions, univers, affinités. */
  personal: boolean;
  identity: BondIdentity;
  /** Type affiché (« Fraternité », « Duo de l'année 2025 », libellé personnalisé). */
  kindLabel: string;
  /** Nom du lien saisi par l'admin, s'il existe. */
  name: string | null;
  description: string | null;
  people: BondPerson[];
  /** Distinction : intitulé et année. */
  award?: { category: string; year: number; kind: "collectif" | "co-laureats" };
  /** Univers commun ou œuvres partagées (affinité). */
  shared?: { label: string; works: string[] };
  /** Lien orienté (mentor vers disciple). */
  directed?: boolean;
  /** Ordre de la relation (admin). */
  position: number;
}

/** Titre par défaut : nom du lien, sinon les prénoms réunis. */
export function bondTitle(b: Pick<Bond, "name" | "people">, design?: BondDesign): string {
  if (design?.title) return design.title;
  if (b.name) return b.name;
  return joinNames(b.people.map((p) => p.name));
}

export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} & ${names[names.length - 1]}`;
}

/** Ordre des membres : réglage de l'admin, puis ordre de la relation. Les personnes sans fiche restent à la fin. */
export function orderedPeople(b: Bond, design?: BondDesign): BondPerson[] {
  if (!design?.order?.length) return b.people;
  const rank = (p: BondPerson) => { const i = p.id != null ? design.order!.indexOf(p.id) : -1; return i < 0 ? 999 : i; };
  return [...b.people].sort((x, y) => rank(x) - rank(y));
}

/** Réglages complets d'une carte (admin > identité > nombre de membres). */
export function resolveBondDesign(b: Bond, design: BondDesign | undefined, universes: (string | null)[] = []): {
  identity: BondIdentity; composition: BondComposition; show: Record<BondShowKey, boolean>;
} {
  const identity = design?.identity ?? b.identity;
  const count = b.people.length;
  const allowed = compositionsFor(count, { identity, illustration: !!design?.illustration });
  // L'illustration commune, quand elle existe, devient le choix par défaut.
  let composition = design?.composition && allowed.includes(design.composition) ? design.composition
    : allowed.includes("illustration") ? "illustration" : defaultComposition(identity, count, seedOf(b.id), universes);
  if (!allowed.includes(composition)) composition = count > 4 ? "groupe" : "cote";
  const show = { ...DEFAULT_BOND_SHOW, ...(design?.show ?? {}) };
  if (!b.award) show.award = false;
  return { identity, composition, show };
}

export function seedOf(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

/** Date du lien lisible en français (« Depuis mars 2021 »), seulement si l'admin l'a donnée. */
export function sinceLabel(since: string | undefined): string | null {
  if (!since || !SINCE.test(since)) return null;
  const [y, m, d] = since.split("-").map(Number);
  const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  if (d) return `Depuis le ${d === 1 ? "1er" : d} ${MONTHS[m - 1]} ${y}`;
  if (m) return `Depuis ${MONTHS[m - 1]} ${y}`;
  return `Depuis ${y}`;
}

/* ------------------------------------------------------------------ Exports */

export const BOND_FORMATS = ["native", "portrait23", "portrait45", "square", "story", "landscape", "wallpaper", "desktop", "a4"] as const;
export type BondFormat = (typeof BOND_FORMATS)[number];
export const BOND_FORMAT_LABEL: Record<BondFormat, string> = {
  native: "Format natif", portrait23: "Portrait 2:3", portrait45: "Portrait 4:5", square: "Carré", story: "Story",
  landscape: "Paysage", wallpaper: "Fond d'écran mobile", desktop: "Fond d'écran ordinateur", a4: "PDF A4",
};
export const BOND_RES = ["hd", "2k", "uhd"] as const;
export type BondRes = (typeof BOND_RES)[number];
export const BOND_TYPES = ["jpeg", "png", "pdf"] as const;
export type BondType = (typeof BOND_TYPES)[number];

type Size = [number, number];
// UHD seulement en paysage (3840 × 2160) : au-delà, le rendu dépasse la limite de 60 s des
// fonctions Vercel (2:3 en 4096 × 6144 mesuré en échec). Les formats portrait s'arrêtent à la 2K.
const SIZES: Record<Exclude<BondFormat, "native">, Partial<Record<BondRes, Size>>> = {
  portrait23: { hd: [1080, 1620], "2k": [2048, 3072] },
  portrait45: { hd: [1080, 1350], "2k": [2048, 2560] },
  square: { hd: [1080, 1080], "2k": [2048, 2048] },
  story: { hd: [1080, 1920], "2k": [1440, 2560] },
  landscape: { hd: [1920, 1080], "2k": [2560, 1440], uhd: [3840, 2160] },
  wallpaper: { hd: [1170, 2532], "2k": [1290, 2796] },
  desktop: { hd: [1920, 1080], "2k": [2560, 1440], uhd: [3840, 2160] },
  a4: { hd: [1240, 1754], "2k": [2480, 3508] },
};

/** Format natif d'une carte : affiche portrait, sauf double page et grands groupes (paysage). */
export function nativeFormat(composition: BondComposition, count: number): Exclude<BondFormat, "native"> {
  return composition === "artbook" || (composition === "groupe" && count > 5) ? "landscape" : "portrait23";
}

export function bondSize(format: Exclude<BondFormat, "native">, res: BondRes): Size {
  const t = SIZES[format];
  return t[res] ?? t["2k"] ?? t.hd!;
}
export function bondResolutions(format: Exclude<BondFormat, "native">): BondRes[] {
  return BOND_RES.filter((r) => !!SIZES[format][r]);
}

/** Taille de composition (pixels « de base ») : la HD du format ; la 2K et l'UHD sont rendues nativement à partir d'elle. */
export function baseSize(format: Exclude<BondFormat, "native">): Size { return SIZES[format].hd!; }

export interface BondExport { format: BondFormat; res: BondRes; type: BondType; faces: Record<string, BondFace>; composition?: BondComposition }

export function bondQuery(id: string, o: BondExport): string {
  const q = new URLSearchParams({ id, format: o.format, res: o.res, type: o.type });
  const f = Object.entries(o.faces).map(([k, v]) => `${k}:${v}`).join(",");
  if (f) q.set("faces", f);
  if (o.composition) q.set("composition", o.composition);
  return q.toString();
}

/** « 14:anime,15:real » vers un objet (valeurs inconnues ignorées). */
export function parseFacesParam(s: string | null | undefined): Record<string, BondFace> {
  const out: Record<string, BondFace> = {};
  for (const part of (s ?? "").split(",").slice(0, 16)) {
    const [k, v] = part.split(":");
    const f = pick(BOND_FACES, v);
    if (/^\d{1,9}$/.test(k ?? "") && f) out[k] = f;
  }
  return out;
}

export const BOND_EXT: Record<BondType, string> = { jpeg: "jpg", png: "png", pdf: "pdf" };
export function bondFileName(b: Pick<Bond, "id" | "people" | "name">, o: BondExport): string {
  const base = slugify(b.name ?? joinNames(b.people.map((p) => p.name))) || "lien";
  const parts = ["kizuna", base];
  if (o.format !== "native") parts.push(o.format);
  parts.push(o.res);
  return `${parts.join("-")}.${o.format === "a4" ? "pdf" : BOND_EXT[o.type]}`;
}
