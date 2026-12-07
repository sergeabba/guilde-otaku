// Liens de la Guilde : types, validation et règles (module pur, client et serveur).
//
// Trois familles strictement séparées, jamais mélangées à l'affichage :
//   1. Liens personnels (Kizuna) : déclarés À LA MAIN par l'admin dans member_relations,
//      publiés seulement avec l'accord des deux membres. Aucun n'est déduit des données.
//   2. Affinités culturelles (Kyōmei) : calculées à partir des favoris réellement partagés,
//      avec la liste des œuvres en justification. Ce n'est pas une relation.
//   3. Liens de communauté (Nakama) : même équipe publiée, cité dans une distinction.
// Le pays, le grade ou la date d'arrivée ne créent jamais de lien.
import { hasJapanese, sameWork, type FavoriteWork } from "./member-extras";

export const RELATION_KINDS = ["amitie", "meilleurs-amis", "couple", "fraternite", "rivalite", "duo", "mentor", "partenaires", "autre"] as const;
export type RelationKind = (typeof RELATION_KINDS)[number];
export type Reciprocity = "mutuelle" | "a_vers_b";
export type RelationStatus = "draft" | "published" | "archived";

/** Libellé français, rōmaji (affiché avec sa traduction) et teinte de chaque type de lien. */
export const KIND_INFO: Record<RelationKind, { label: string; romaji: string; color: string; directed?: boolean }> = {
  amitie: { label: "Amitié", romaji: "Yūjō", color: "#e9a23b" },
  "meilleurs-amis": { label: "Meilleurs amis", romaji: "Shin'yū", color: "#f0c24b" },
  couple: { label: "Couple", romaji: "Koibito", color: "#e0567a" },
  fraternite: { label: "Fraternité", romaji: "Kyōdai", color: "#c9783b" },
  rivalite: { label: "Rivalité", romaji: "Raibaru", color: "#d7332b" },
  duo: { label: "Duo", romaji: "Konbi", color: "#3b8fe0" },
  mentor: { label: "Mentor et disciple", romaji: "Shitei", color: "#8a6bd8", directed: true },
  partenaires: { label: "Partenaires", romaji: "Aibō", color: "#2fa58c" },
  autre: { label: "Autre", romaji: "Kizuna", color: "#9a9184" },
};

export interface RelationMoment { title: string; year?: number }
export interface MemberRelation {
  id: number; member_a: number; member_b: number; kind: RelationKind; custom_label: string | null;
  name: string | null; description: string | null; moments: RelationMoment[]; illustration: string | null;
  reciprocity: Reciprocity; level: number | null; consent_a: boolean; consent_b: boolean;
  status: RelationStatus; position: number; created_at?: string; updated_at?: string;
}
export type RelationRow = Omit<MemberRelation, "id" | "created_at" | "updated_at">;

/** Nom affiché du type (libellé personnalisé pour « autre »). */
export const kindLabel = (r: Pick<MemberRelation, "kind" | "custom_label">) => (r.kind === "autre" && r.custom_label ? r.custom_label : KIND_INFO[r.kind].label);

const txt = (v: unknown, max: number): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim().replace(/\s+/g, " ");
  return t ? t.slice(0, max) : null;
};

/** Contrôle complet d'une relation envoyée par l'admin (mêmes règles que la migration SQL). */
export function validateRelation(input: Record<string, unknown>, knownIds: Set<number>): { row: RelationRow } | { error: string } {
  const a = Number(input.member_a), b = Number(input.member_b);
  if (!knownIds.has(a) || !knownIds.has(b)) return { error: "Choisis deux membres de la Guilde." };
  if (a === b) return { error: "Une relation relie deux membres différents." };
  const kind = input.kind as RelationKind;
  if (!RELATION_KINDS.includes(kind)) return { error: "Type de relation inconnu." };
  const custom = kind === "autre" ? txt(input.custom_label, 40) : null;
  if (kind === "autre" && (!custom || custom.length < 2)) return { error: "Donne un nom au type personnalisé." };
  const name = txt(input.name, 60);
  const description = txt(input.description, 600);
  for (const t of [custom, name, description]) if (t && hasJapanese(t)) return { error: "Écris les mots japonais en rōmaji (pas de kana ni de kanji)." };
  const illustration = txt(input.illustration, 400);
  if (illustration && !/^(https:\/\/|\/)\S+$/.test(illustration)) return { error: "L'illustration doit être une adresse https:// ou un chemin du site." };
  const moments: RelationMoment[] = [];
  if (Array.isArray(input.moments)) for (const raw of input.moments.slice(0, 8)) {
    const o = (raw ?? {}) as Record<string, unknown>;
    const title = txt(o.title, 120);
    if (!title) continue;
    if (hasJapanese(title)) return { error: "Écris les mots japonais en rōmaji (pas de kana ni de kanji)." };
    const year = Number(o.year);
    moments.push(Number.isInteger(year) && year >= 1990 && year <= 2100 ? { title, year } : { title });
  }
  const reciprocity: Reciprocity = kind === "mentor" || input.reciprocity === "a_vers_b" ? "a_vers_b" : "mutuelle";
  const lv = Number(input.level);
  const level = Number.isInteger(lv) && lv >= 1 && lv <= 10 ? lv : null;
  const consent_a = input.consent_a === true, consent_b = input.consent_b === true;
  const status: RelationStatus = (["draft", "published", "archived"] as const).includes(input.status as RelationStatus) ? (input.status as RelationStatus) : "draft";
  if (status === "published" && !(consent_a && consent_b)) return { error: "Pour publier, coche l'accord des deux membres (demande-leur d'abord)." };
  const position = Math.max(0, Math.min(999, Math.round(Number(input.position) || 0)));
  // Lien mutuel : paire rangée dans l'ordre (évite les doublons A-B / B-A).
  const [ma, mb] = reciprocity === "mutuelle" && a > b ? [b, a] : [a, b];
  const [ca, cb] = ma === a ? [consent_a, consent_b] : [consent_b, consent_a];
  return { row: { member_a: ma, member_b: mb, kind, custom_label: custom, name, description, moments, illustration, reciprocity, level, consent_a: ca, consent_b: cb, status, position } };
}

/** Rôle d'un membre dans un lien orienté (« Mentor » / « Disciple »), sinon null. */
export function roleOf(r: Pick<MemberRelation, "kind" | "reciprocity" | "member_a">, id: number): string | null {
  if (r.reciprocity !== "a_vers_b") return null;
  if (r.kind === "mentor") return r.member_a === id ? "Mentor" : "Disciple";
  return r.member_a === id ? "À l'origine du lien" : "Destinataire du lien";
}

// ─── Affinités culturelles : favoris réellement partagés, justifiés ─────────────

export interface AffinityWork { title: string; raw: FavoriteWork }
export interface AffinityMember { id: number; works: AffinityWork[] }
export interface Affinity { a: number; b: number; shared: string[] }

/**
 * Paires de membres qui partagent au moins `min` œuvres favorites. La justification est la
 * liste exacte des titres partagés ; rien d'autre n'entre dans le calcul.
 */
export function culturalAffinities(members: AffinityMember[], min = 1): Affinity[] {
  const out: Affinity[] = [];
  for (let i = 0; i < members.length; i++) for (let j = i + 1; j < members.length; j++) {
    const A = members[i], B = members[j];
    const shared = A.works.filter((w) => B.works.some((v) => sameWork(w.raw, v.raw))).map((w) => w.title);
    if (shared.length >= min) out.push({ a: A.id, b: B.id, shared: [...new Set(shared)] });
  }
  return out.sort((x, y) => y.shared.length - x.shared.length || x.a - y.a);
}
