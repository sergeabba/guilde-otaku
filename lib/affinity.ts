// Affinités entre membres (Kyōmei et Nakama) : calcul pur, transparent et configurable.
// Trois informations ne sont jamais confondues :
//   1. l'univers d'origine du personnage incarné (portrait anime, `portraitSeries`) ;
//   2. les œuvres favorites du membre (`favoriteAnime`, `favoriteManga`) ;
//   3. l'anime associé à son grade (`rankLogos`) : jamais utilisé ici.
// Chaque paire donne UNE carte qui rassemble toutes ses raisons ; le poids d'une raison sert
// seulement à ordonner les cartes, il n'est jamais affiché en pourcentage.
import { DEFAULT_FAMILIES, type FranchiseFamily } from "../data/franchises";
import { sameWork, type FavoriteWork } from "./member-extras";

export type { FranchiseFamily } from "../data/franchises";

export const REASON_KINDS = ["univers", "saga", "favori", "favori-saga", "musique", "artiste", "equipe", "distinction"] as const;
export type ReasonKind = (typeof REASON_KINDS)[number];
/** Kyōmei : goûts et univers ; Nakama : vie de communauté enregistrée. */
export const REASON_FAMILY: Record<ReasonKind, "kyomei" | "nakama"> = {
  univers: "kyomei", saga: "kyomei", favori: "kyomei", "favori-saga": "kyomei", musique: "kyomei", artiste: "kyomei",
  equipe: "nakama", distinction: "nakama",
};
export const REASON_LABEL: Record<ReasonKind, string> = {
  univers: "Même univers",
  saga: "Même saga",
  favori: "Favori commun",
  "favori-saga": "Même saga favorite",
  musique: "Même musique",
  artiste: "Même artiste",
  equipe: "Même équipe",
  distinction: "Distinction partagée",
};
export const DEFAULT_WEIGHTS: Record<ReasonKind, number> = {
  univers: 6, saga: 4, favori: 2, "favori-saga": 1, musique: 1.5, artiste: 0.5, equipe: 1, distinction: 2,
};

export interface AffinityConfig {
  families: FranchiseFamily[];
  /** Titre normalisé → identifiant de famille, ou « aucune » pour l'exclure de toute famille. */
  titleMap: Record<string, string>;
  /** Paires masquées (« 3-15 ») ou raisons masquées d'une paire (« 3-15:favori »). */
  hidden: string[];
  weights: Record<ReasonKind, number>;
}
export const DEFAULT_CONFIG: AffinityConfig = { families: DEFAULT_FAMILIES, titleMap: {}, hidden: [], weights: DEFAULT_WEIGHTS };

export const NO_FAMILY = "aucune";

/** Titre comparable : minuscules, sans accents, apostrophes retirées, ponctuation en espaces. */
export function normTitle(t: string): string {
  return t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’`]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
}

/** Famille d'un titre (réglage de l'admin d'abord, puis alias exact ou préfixe sur un mot entier). */
export function familyOf(title: string, cfg: Pick<AffinityConfig, "families" | "titleMap">): FranchiseFamily | null {
  const t = normTitle(title);
  if (!t) return null;
  const forced = cfg.titleMap[t];
  if (forced === NO_FAMILY) return null;
  if (forced) return cfg.families.find((f) => f.id === forced) ?? null;
  let best: { f: FranchiseFamily; len: number } | null = null;
  for (const f of cfg.families) for (const raw of f.aliases) {
    const a = normTitle(raw);
    if (!a) continue;
    const hit = t === a || (!f.exact && t.startsWith(`${a} `));
    if (hit && (!best || a.length > best.len)) best = { f, len: a.length };
  }
  return best?.f ?? null;
}

export interface AffinityWork { title: string; raw: FavoriteWork }
export interface AffinityInput {
  id: number;
  /** Œuvre d'origine du personnage incarné (portrait anime). */
  origin: { title: string; ref: string } | null;
  works: AffinityWork[];
  tracks: { key: string; title: string; artist: string }[];
  teams: { id: number; name: string }[];
  awards: { key: string; title: string; year?: number }[];
}

export interface Reason { kind: ReasonKind; text: string; detail?: string }
export interface PairAffinity { a: number; b: number; reasons: Reason[]; score: number }

export const pairKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

const KIND_WORD: Record<string, string> = { ANIME: "anime", MANGA: "manga" };

/** Toutes les raisons qui rapprochent deux membres, sans doublon. */
export function reasonsBetween(A: AffinityInput, B: AffinityInput, cfg: AffinityConfig): Reason[] {
  const out: Reason[] = [];
  // 1. Univers d'origine des personnages incarnés.
  if (A.origin && B.origin) {
    if (A.origin.ref === B.origin.ref) {
      out.push({ kind: "univers", text: `Chacun incarne un personnage de ${A.origin.title}.` });
    } else {
      const fa = familyOf(A.origin.title, cfg), fb = familyOf(B.origin.title, cfg);
      if (fa && fb && fa.id === fb.id) out.push({ kind: "saga", text: `Leurs personnages viennent de la saga ${fa.label}.`, detail: `${A.origin.title} et ${B.origin.title}` });
    }
  }
  // 2. Œuvres favorites : même œuvre, sinon même saga.
  const sameDone = new Set<string>();
  for (const w of A.works) {
    const v = B.works.find((x) => sameWork(w.raw, x.raw));
    if (!v || sameDone.has(normTitle(w.title))) continue;
    sameDone.add(normTitle(w.title));
    out.push({ kind: "favori", text: `${w.title} parmi leurs ${KIND_WORD[w.raw.kind] ?? "œuvre"}s favoris.` });
  }
  const sagaDone = new Set<string>();
  for (const w of A.works) {
    const fw = familyOf(w.title, cfg);
    if (!fw || sagaDone.has(fw.id)) continue;
    const v = B.works.find((x) => !sameWork(w.raw, x.raw) && familyOf(x.title, cfg)?.id === fw.id);
    if (!v || A.works.some((y) => B.works.some((z) => sameWork(y.raw, z.raw)) && familyOf(y.title, cfg)?.id === fw.id)) continue;
    sagaDone.add(fw.id);
    out.push({ kind: "favori-saga", text: `La saga ${fw.label} dans leurs favoris.`, detail: `${w.title} et ${v.title}` });
  }
  // 3. Musique : même morceau, sinon même artiste.
  const trackDone = new Set<string>();
  for (const t of A.tracks) {
    if (B.tracks.some((u) => u.key === t.key) && !trackDone.has(t.key)) {
      trackDone.add(t.key);
      out.push({ kind: "musique", text: `${t.title || "Le même morceau"}${t.artist ? `, ${t.artist}` : ""}, dans leurs musiques.` });
    }
  }
  const artists = new Set(A.tracks.filter((t) => !trackDone.has(t.key) && t.artist).map((t) => normTitle(t.artist)));
  const artistDone = new Set<string>();
  for (const u of B.tracks) {
    const k = normTitle(u.artist);
    if (k && artists.has(k) && !trackDone.has(u.key) && !artistDone.has(k)) { artistDone.add(k); out.push({ kind: "artiste", text: `${u.artist} dans leurs musiques.` }); }
  }
  // 4. Communauté : équipes et distinctions collectives réellement saisies.
  for (const t of A.teams) if (B.teams.some((u) => u.id === t.id)) out.push({ kind: "equipe", text: `Même équipe : ${t.name}.` });
  for (const w of A.awards) if (B.awards.some((u) => u.key === w.key)) out.push({ kind: "distinction", text: `${w.title}${w.year && !w.title.includes(String(w.year)) ? ` ${w.year}` : ""}, ensemble.` });

  const key = pairKey(A.id, B.id);
  return out.filter((r) => !cfg.hidden.includes(`${key}:${r.kind}`));
}

export function scoreOf(reasons: Reason[], weights: Record<ReasonKind, number>): number {
  return reasons.reduce((s, r) => s + (weights[r.kind] ?? 0), 0);
}

/** Toutes les paires (jamais un membre avec lui-même, une seule fois par paire), triées par pertinence. */
export function computeAffinities(members: AffinityInput[], cfg: AffinityConfig = DEFAULT_CONFIG): PairAffinity[] {
  const seen = new Set<number>();
  const list = members.filter((m) => !seen.has(m.id) && seen.add(m.id));
  const out: PairAffinity[] = [];
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const A = list[i], B = list[j];
    if (cfg.hidden.includes(pairKey(A.id, B.id))) continue;
    const reasons = reasonsBetween(A, B, cfg);
    if (reasons.length) out.push({ a: Math.min(A.id, B.id), b: Math.max(A.id, B.id), reasons, score: scoreOf(reasons, cfg.weights) });
  }
  return out.sort((x, y) => y.score - x.score || x.a - y.a || x.b - y.b);
}

/** Affinités d'un membre, vues depuis sa fiche. */
export function affinitiesOf(id: number, all: PairAffinity[]): { other: number; reasons: Reason[]; score: number }[] {
  return all.filter((p) => p.a === id || p.b === id).map((p) => ({ other: p.a === id ? p.b : p.a, reasons: p.reasons, score: p.score }));
}

/** Membres regroupés par univers d'origine (au moins deux), pour la page des liens. */
export function universeGroups(members: AffinityInput[], cfg: AffinityConfig = DEFAULT_CONFIG, minSize = 2): { id: string; label: string; works: string[]; members: number[] }[] {
  const groups = new Map<string, { id: string; label: string; works: Set<string>; members: number[] }>();
  for (const m of members) {
    if (!m.origin) continue;
    const f = familyOf(m.origin.title, cfg);
    const id = f ? `f:${f.id}` : `s:${m.origin.ref}`;
    const g = groups.get(id) ?? { id, label: f?.label ?? m.origin.title, works: new Set<string>(), members: [] };
    g.works.add(m.origin.title);
    if (!g.members.includes(m.id)) g.members.push(m.id);
    groups.set(id, g);
  }
  return [...groups.values()].filter((g) => g.members.length >= minSize)
    .map((g) => ({ id: g.id, label: g.label, works: [...g.works], members: g.members }))
    .sort((a, b) => b.members.length - a.members.length || a.label.localeCompare(b.label, "fr"));
}

/** Valide un réglage venu de l'admin (tout ce qui est inconnu est ignoré). */
export function sanitizeConfig(raw: unknown): AffinityConfig {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const families: FranchiseFamily[] = Array.isArray(o.families)
    ? o.families.flatMap((f) => {
      const x = (f ?? {}) as Record<string, unknown>;
      const id = str(x.id, 60).toLowerCase().replace(/[^a-z0-9-]+/g, "-");
      const label = str(x.label, 80);
      const aliases = Array.isArray(x.aliases) ? [...new Set(x.aliases.map((a) => normTitle(str(a, 120))).filter(Boolean))].slice(0, 30) : [];
      return id && id !== NO_FAMILY && label && aliases.length ? [{ id, label, aliases, ...(x.exact === true ? { exact: true } : {}) }] : [];
    }).slice(0, 300)
    : DEFAULT_FAMILIES;
  const ids = new Set(families.map((f) => f.id));
  const titleMap: Record<string, string> = {};
  if (o.titleMap && typeof o.titleMap === "object") for (const [k, v] of Object.entries(o.titleMap as Record<string, unknown>)) {
    const t = normTitle(k), f = str(v, 60);
    if (t && (f === NO_FAMILY || ids.has(f))) titleMap[t] = f;
  }
  const hidden = Array.isArray(o.hidden)
    ? [...new Set(o.hidden.filter((h): h is string => typeof h === "string" && /^\d+-\d+(:[a-z-]+)?$/.test(h)))].slice(0, 2000)
    : [];
  const weights = { ...DEFAULT_WEIGHTS };
  if (o.weights && typeof o.weights === "object") for (const k of REASON_KINDS) {
    const v = (o.weights as Record<string, unknown>)[k];
    if (typeof v === "number" && Number.isFinite(v)) weights[k] = Math.max(0, Math.min(20, v));
  }
  return { families, titleMap, hidden, weights };
}
