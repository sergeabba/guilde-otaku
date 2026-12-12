// Bibliothèque musicale de la Guilde : catalogue central des sources audio choisies par
// l'administrateur (fichiers importés, liens YouTube ou Spotify), rangé dans site_settings
// (clé "music-library"). Une fiche de membre copie la piste choisie dans son `extras` (lecture
// publique sans requête de plus) ; la bibliothèque garde la référence unique et indique
// quels membres l'utilisent. Rien n'est attribué automatiquement à un membre.
import { parseTrack, type MemberTrack } from "./member-extras";

export const LIBRARY_KEY = "music-library";
export const MAX_LIBRARY = 400;

export const LIBRARY_TAGS = ["theme", "ost", "favori", "ceremonie", "accueil", "generique"] as const;
export type LibraryTag = (typeof LIBRARY_TAGS)[number];
export const LIBRARY_TAG_LABEL: Record<LibraryTag, string> = {
  theme: "Thème de personnage", ost: "OST", favori: "Musique favorite", ceremonie: "Cérémonie", accueil: "Accueil", generique: "Générique",
};

export interface LibraryTrack extends MemberTrack {
  /** Clé stable : fournisseur + identifiant (aucun doublon possible). */
  key: string;
  tags?: LibraryTag[];
  addedAt?: string;
}

export const trackKey = (t: { provider: string; id: string }) => `${t.provider}:${t.id}`;

/** Valide le contenu stocké : pistes reconnues, sans doublon, bornées. */
export function parseLibrary(v: unknown): LibraryTrack[] {
  const list = v && typeof v === "object" && Array.isArray((v as { tracks?: unknown }).tracks) ? (v as { tracks: unknown[] }).tracks : [];
  const out: LibraryTrack[] = [];
  const seen = new Set<string>();
  for (const raw of list.slice(0, MAX_LIBRARY)) {
    const t = parseTrack(raw);
    if (!t) continue;
    const key = trackKey(t);
    if (seen.has(key)) continue;
    seen.add(key);
    const r = raw as Record<string, unknown>;
    const tags = Array.isArray(r.tags) ? [...new Set(r.tags.filter((x): x is LibraryTag => (LIBRARY_TAGS as readonly string[]).includes(x as string)))] : [];
    const addedAt = typeof r.addedAt === "string" && !Number.isNaN(Date.parse(r.addedAt)) ? r.addedAt : undefined;
    out.push({ ...t, key, ...(tags.length ? { tags } : {}), ...(addedAt ? { addedAt } : {}) });
  }
  return out;
}

/** Piste de membre tirée d'une entrée de bibliothèque (sans les champs propres au catalogue). */
export function toMemberTrack(t: LibraryTrack): MemberTrack {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- on retire les champs du catalogue
  const { key, tags, addedAt, ...rest } = t;
  return rest;
}

/** Ajoute ou met à jour une piste (même clé : les réglages sont remplacés, les étiquettes fusionnées). */
export function upsertLibrary(list: LibraryTrack[], t: MemberTrack, tags: LibraryTag[] = [], now = new Date().toISOString()): LibraryTrack[] {
  const key = trackKey(t);
  const i = list.findIndex((x) => x.key === key);
  if (i < 0) return [{ ...t, key, ...(tags.length ? { tags } : {}), addedAt: now }, ...list].slice(0, MAX_LIBRARY);
  const prev = list[i];
  const merged = [...new Set([...(prev.tags ?? []), ...tags])];
  const next = [...list];
  next[i] = { ...prev, ...t, key, ...(merged.length ? { tags: merged } : {}) };
  return next;
}

export interface LibraryUse { memberId: number; name: string; slot: "theme" | "favori" | "ost" }

/** Membres qui utilisent chaque piste (thème, favoris, OST), pour éviter les suppressions à l'aveugle. */
export function libraryUsage(members: { id: number; name: string; extras?: { characterTheme?: MemberTrack; music?: MemberTrack[]; favoriteOst?: MemberTrack[] } | null }[]): Map<string, LibraryUse[]> {
  const m = new Map<string, LibraryUse[]>();
  const add = (k: string, u: LibraryUse) => m.set(k, [...(m.get(k) ?? []), u]);
  for (const f of members) {
    const x = f.extras ?? {};
    if (x.characterTheme) add(trackKey(x.characterTheme), { memberId: f.id, name: f.name, slot: "theme" });
    for (const t of x.music ?? []) add(trackKey(t), { memberId: f.id, name: f.name, slot: "favori" });
    for (const t of x.favoriteOst ?? []) add(trackKey(t), { memberId: f.id, name: f.name, slot: "ost" });
  }
  return m;
}
