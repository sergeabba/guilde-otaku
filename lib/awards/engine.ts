// Guilde Otaku Awards : configuration des catégories, phases et validation des réponses.
// Fonctions pures, partagées par le serveur (qui fait foi) et l'interface (qui guide).
import {
  BALLOT_KINDS, CANDIDATE_TYPES, CATEGORY_STATUSES, EDITION_STATUSES, TIE_BREAKS,
  type Answer, type BallotKind, type Category, type CategoryConfig, type ChoiceOption, type Edition, type Nominee, type WorkVote,
} from "./types";
import { FAMILY_IDS } from "./families";

/** Catégories des Awards 2026 autorisant la recherche dynamique Anime/Manga côté votant. */
export const WORK_SEARCH_SLUGS: Record<string, "ANIME" | "MANGA"> = {
  "anime-de-l-annee": "ANIME",
  "manga-le-plus-discute": "MANGA",
  "anime-sous-estime": "ANIME",
};

export const workSearchKind = (slug?: string | null): "ANIME" | "MANGA" | null =>
  slug && Object.hasOwn(WORK_SEARCH_SLUGS, slug) ? WORK_SEARCH_SLUGS[slug] : null;

export const KIND_LABEL: Record<BallotKind, string> = {
  single: "Choix unique",
  multi: "Choix multiples",
  ranked: "Classement par préférence",
  pair: "Composer un duo ou un groupe",
  yesno: "Oui ou non",
  choices: "Choix personnalisés",
  free: "Réponse libre",
};

export const MAX_NOMINEES = 40;
export const MAX_POINTS = 100;

const int = (v: unknown, lo: number, hi: number, d: number) => {
  const n = typeof v === "string" && v.trim() !== "" ? Number(v) : v;
  return typeof n === "number" && Number.isInteger(n) && n >= lo && n <= hi ? n : d;
};
const bool = (v: unknown, d: boolean) => (typeof v === "boolean" ? v : d);
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Barème par défaut d'un classement de n places : n, n-1, ..., 1 (Borda). */
export const defaultPoints = (n: number) => Array.from({ length: Math.max(1, n) }, (_, i) => Math.max(1, n) - i);

/**
 * Configuration d'une catégorie, toujours complète et cohérente avec son type. Une valeur
 * absente ou invalide prend la valeur par défaut, jamais une valeur devinée.
 */
export function parseConfig(kind: BallotKind, raw: unknown): CategoryConfig {
  const o = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const choices: ChoiceOption[] = [];
  if (kind === "choices" && Array.isArray(o.choices)) {
    const seen = new Set<string>();
    for (const c of o.choices.slice(0, 20)) {
      const label = clean((c as Record<string, unknown>)?.label, 80);
      let id = clean((c as Record<string, unknown>)?.id, 24).toLowerCase().replace(/[^a-z0-9_-]/g, "");
      if (!label) continue;
      if (!id) id = `c${choices.length + 1}`;
      if (seen.has(id)) continue;
      seen.add(id);
      choices.push({ id, label });
    }
  }
  let min = 1, max = 1;
  if (kind === "multi" || kind === "choices") { min = int(o.min, 1, MAX_NOMINEES, 1); max = int(o.max, 1, MAX_NOMINEES, kind === "multi" ? 3 : 1); }
  if (kind === "ranked") { min = int(o.min, 1, 10, 3); max = int(o.max, 1, 10, 3); }
  if (kind === "pair") { min = int(o.min, 2, 8, 2); max = int(o.max, 2, 8, 2); }
  if (min > max) min = max;
  if (kind === "choices" && choices.length) max = Math.min(max, choices.length);
  if (min > max) min = max;
  let points = defaultPoints(max);
  if (kind === "ranked" && Array.isArray(o.points)) {
    const p = o.points.map((x) => int(x, 0, MAX_POINTS, -1)).filter((x) => x >= 0).slice(0, max);
    // Un barème doit couvrir chaque place, ne jamais augmenter et donner des points à la 1re place.
    if (p.length === max && p[0] > 0 && p.every((x, i) => i === 0 || x <= p[i - 1])) points = p;
  }
  const gMax = int(o.groupMax, 2, 16, 8), gMin = int(o.groupMin, 2, 16, 2);
  const tieBreak = TIE_BREAKS.includes(o.tieBreak as never) ? (o.tieBreak as CategoryConfig["tieBreak"]) : "ex_aequo";
  return {
    min, max,
    points: kind === "ranked" ? points : [],
    allowAbstain: bool(o.allowAbstain, true),
    required: bool(o.required, false),
    allowSelfVote: bool(o.allowSelfVote, false),
    allowChange: bool(o.allowChange, true),
    // « Plus de premières places » n'a de sens que pour un classement.
    tieBreak: tieBreak === "first_places" && kind !== "ranked" ? "ex_aequo" : tieBreak,
    choices,
    maxLength: kind === "free" ? int(o.maxLength, 20, 1000, 280) : 0,
    family: typeof o.family === "string" && FAMILY_IDS.includes(o.family) ? o.family : "",
    honorary: bool(o.honorary, false),
    candidate: CANDIDATE_TYPES.includes(o.candidate as never) ? (o.candidate as CategoryConfig["candidate"]) : "libre",
    groupMin: Math.min(gMin, gMax),
    groupMax: gMax,
    coLaureates: bool(o.coLaureates, false),
    ...(o.publishRanking === true ? { publishRanking: true } : {}),
  };
}

/** Problèmes qui empêchent d'ouvrir une catégorie au vote (affichés dans l'admin). */
export function categoryIssues(c: Pick<Category, "kind" | "config" | "question" | "title"> & { slug?: string }, nominees: Pick<Nominee, "withdrawn" | "memberIds">[]): string[] {
  const out: string[] = [];
  const live = nominees.filter((n) => !n.withdrawn);
  const isWorkSearch = !!workSearchKind(c.slug);
  if (c.config.honorary) { out.push("Distinction honorifique : elle se remet sans nomination ni scrutin."); return out; }
  if (!c.title.trim()) out.push("La catégorie n'a pas de titre.");
  if (!c.question.trim()) out.push("La question de vote est vide.");
  if (["single", "multi", "ranked"].includes(c.kind) && !isWorkSearch && live.length < 2) out.push("Il faut au moins deux nommés.");
  if (c.kind === "multi" && c.config.max > live.length) out.push("Le maximum de choix dépasse le nombre de nommés.");
  if (c.kind === "ranked" && c.config.max > live.length) out.push("Le classement demande plus de places qu'il n'y a de nommés.");
  if (c.kind === "pair" && live.filter((n) => n.memberIds.length === 1).length < c.config.max) out.push("Pas assez de membres pour composer le duo ou le groupe.");
  if (c.kind === "choices" && c.config.choices.length < 2) out.push("Il faut au moins deux options.");
  return out;
}

const time = (s: string | null) => (s ? Date.parse(s) : NaN);

/** Le scrutin de l'édition est-il ouvert à cet instant ? (le serveur refait ce contrôle en base) */
export function editionVoting(e: Pick<Edition, "status" | "voteOpensAt" | "voteClosesAt">, now = Date.now()): boolean {
  if (e.status !== "voting") return false;
  const a = time(e.voteOpensAt), b = time(e.voteClosesAt);
  return !(a > now) && !(b <= now);
}

export function categoryOpen(e: Pick<Edition, "status" | "voteOpensAt" | "voteClosesAt">, c: Pick<Category, "status" | "opensAt" | "closesAt">, now = Date.now()): boolean {
  if (!editionVoting(e, now) || c.status !== "open") return false;
  const a = time(c.opensAt), b = time(c.closesAt);
  return !(a > now) && !(b <= now);
}

/** Phase affichée au public. */
export type PublicPhase = "soon" | "nominations" | "voting" | "paused" | "closed" | "results" | "archived";
export function publicPhase(e: Pick<Edition, "status" | "voteOpensAt" | "voteClosesAt">, now = Date.now()): PublicPhase {
  switch (e.status) {
    case "draft": case "announced": return "soon";
    case "nominations": return "nominations";
    case "voting": {
      if (time(e.voteClosesAt) <= now) return "closed";
      if (time(e.voteOpensAt) > now) return "nominations";
      return "voting";
    }
    case "paused": return "paused";
    case "closed": return "closed";
    case "results": return "results";
    default: return "archived";
  }
}

export const isEditionStatus = (s: unknown): s is Edition["status"] => EDITION_STATUSES.includes(s as never);
export const isCategoryStatus = (s: unknown): s is Category["status"] => CATEGORY_STATUSES.includes(s as never);
export const isBallotKind = (s: unknown): s is BallotKind => BALLOT_KINDS.includes(s as never);

export interface AnswerContext {
  /** Membre du votant, s'il est connu, pour la règle du vote pour soi-même. */
  voterMemberId: number | null;
}

const ids = (v: unknown): number[] | null => (Array.isArray(v) && v.every((x) => Number.isInteger(x)) ? (v as number[]) : null);

const WORK_PROVIDERS = new Set(["anilist", "jikan", "tmdb", "mangadex", "manual"]);

function validateWorkVote(raw: unknown, expectedKind: "ANIME" | "MANGA"): { ok: WorkVote } | { error: string } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { error: "Œuvre illisible." };
  const w = raw as Record<string, unknown>;
  if (w.kind !== expectedKind) return { error: expectedKind === "ANIME" ? "Choisis un anime." : "Choisis un manga." };
  const title = clean(w.title, 150);
  if (!title) return { error: "Le titre de l'œuvre est obligatoire." };
  const provider = typeof w.provider === "string" && WORK_PROVIDERS.has(w.provider) ? (w.provider as WorkVote["provider"]) : null;
  if (!provider) return { error: "Fournisseur d'œuvre inconnu." };
  const externalId = clean(w.externalId, 120);
  const canonicalKey = clean(w.canonicalKey, 160);
  if (!externalId || !canonicalKey) return { error: "Identifiant d'œuvre manquant." };
  let coverUrl: string | null = null;
  if (typeof w.coverUrl === "string" && w.coverUrl.trim()) {
    const s = w.coverUrl.trim().slice(0, 500);
    if (s.startsWith("/") && !s.startsWith("//")) coverUrl = s;
    else {
      try { const u = new URL(s); if (u.protocol === "https:") coverUrl = u.toString(); } catch { /* ignoré */ }
    }
  }
  const year = typeof w.year === "number" && Number.isInteger(w.year) && w.year >= 1900 && w.year <= 2100 ? w.year : null;
  const crossIds: WorkVote["crossIds"] = {};
  if (w.crossIds && typeof w.crossIds === "object" && !Array.isArray(w.crossIds)) {
    const c = w.crossIds as Record<string, unknown>;
    if (typeof c.anilistId === "number" && Number.isInteger(c.anilistId) && c.anilistId > 0) crossIds.anilistId = c.anilistId;
    if (typeof c.malId === "number" && Number.isInteger(c.malId) && c.malId > 0) crossIds.malId = c.malId;
  }
  const altTitles = Array.isArray(w.altTitles)
    ? w.altTitles.map((x) => clean(x, 150)).filter(Boolean).slice(0, 6)
    : [];
  const out: WorkVote = {
    canonicalKey,
    provider,
    externalId,
    ...(Object.keys(crossIds).length ? { crossIds } : {}),
    kind: expectedKind,
    title,
    ...(altTitles.length ? { altTitles } : {}),
    ...(coverUrl ? { coverUrl } : {}),
    ...(year ? { year } : {}),
    ...(w.manual === true || provider === "manual" ? { manual: true } : {}),
  };
  return { ok: out };
}

/**
 * Valide une réponse brute pour une catégorie et la renvoie sous forme normalisée.
 * `null` en entrée signifie « pas de réponse » (autorisé seulement si la catégorie n'est
 * pas obligatoire). Toute autre forme inattendue est refusée, jamais corrigée en silence.
 */
export function validateAnswer(c: Pick<Category, "kind" | "config"> & { slug?: string }, nominees: Nominee[], raw: unknown, ctx: AnswerContext): { ok: Answer | null } | { error: string } {
  const cfg = c.config;
  if (raw == null) return cfg.required ? { error: "Cette catégorie est obligatoire." } : { ok: null };
  if (typeof raw !== "object" || Array.isArray(raw)) return { error: "Réponse illisible." };
  const o = raw as Record<string, unknown>;
  if (o.abstain === true) {
    if (Object.keys(o).length !== 1) return { error: "Réponse illisible." };
    return cfg.allowAbstain ? { ok: { abstain: true } } : { error: "L'abstention n'est pas autorisée dans cette catégorie." };
  }
  const only = (k: string) => Object.keys(o).length === 1 && k in o;
  if (only("work")) {
    const wk = workSearchKind(c.slug);
    if (!wk) return { error: "La recherche libre d'œuvre n'est pas activée dans cette catégorie." };
    const r = validateWorkVote(o.work, wk);
    return "error" in r ? r : { ok: { work: r.ok } };
  }
  const live = new Map(nominees.filter((n) => !n.withdrawn).map((n) => [n.id, n]));
  const self = (n: Nominee | undefined) => ctx.voterMemberId != null && !!n && n.memberIds.includes(ctx.voterMemberId);
  const selfMsg = "Le vote pour soi-même n'est pas autorisé dans cette catégorie.";
  const pick = (list: number[], lo: number, hi: number): string | null => {
    if (new Set(list).size !== list.length) return "Un même nommé est choisi deux fois.";
    if (list.length < lo || list.length > hi) return lo === hi ? `Choisis exactement ${lo} nommé${lo > 1 ? "s" : ""}.` : `Choisis entre ${lo} et ${hi} nommés.`;
    for (const id of list) {
      const n = live.get(id);
      if (!n) return "Ce nommé n'existe pas ou a été retiré.";
      if (!cfg.allowSelfVote && self(n)) return selfMsg;
    }
    return null;
  };

  switch (c.kind) {
    case "single": {
      if (!only("nominee") || !Number.isInteger(o.nominee)) return { error: "Choisis un nommé." };
      const err = pick([o.nominee as number], 1, 1);
      return err ? { error: err } : { ok: { nominee: o.nominee as number } };
    }
    case "multi": {
      const l = ids(o.nominees);
      if (!only("nominees") || !l) return { error: "Sélection illisible." };
      const err = pick(l, cfg.min, cfg.max);
      return err ? { error: err } : { ok: { nominees: [...l] } };
    }
    case "ranked": {
      const l = ids(o.ranking);
      if (!only("ranking") || !l) return { error: "Classement illisible." };
      const err = pick(l, cfg.min, cfg.max);
      return err ? { error: err } : { ok: { ranking: [...l] } };
    }
    case "pair": {
      const l = ids(o.members);
      if (!only("members") || !l) return { error: "Composition illisible." };
      // Le duo se compose parmi les nommés individuels de la catégorie.
      const err = pick(l, cfg.min, cfg.max);
      if (err) return { error: err };
      if (l.some((id) => live.get(id)!.memberIds.length !== 1)) return { error: "Un duo se compose de membres individuels." };
      return { ok: { members: [...l].sort((a, b) => a - b) } };
    }
    case "yesno":
      return only("value") && (o.value === "yes" || o.value === "no") ? { ok: { value: o.value } } : { error: "Réponds par oui ou par non." };
    case "choices": {
      const l = Array.isArray(o.choices) && o.choices.every((x) => typeof x === "string") ? (o.choices as string[]) : null;
      if (!only("choices") || !l) return { error: "Choix illisible." };
      const known = new Set(cfg.choices.map((x) => x.id));
      if (new Set(l).size !== l.length) return { error: "Une même option est choisie deux fois." };
      if (l.some((x) => !known.has(x))) return { error: "Option inconnue." };
      if (l.length < cfg.min || l.length > cfg.max) return { error: cfg.min === cfg.max ? `Choisis ${cfg.min} option${cfg.min > 1 ? "s" : ""}.` : `Choisis entre ${cfg.min} et ${cfg.max} options.` };
      return { ok: { choices: [...l] } };
    }
    case "free": {
      if (!only("text") || typeof o.text !== "string") return { error: "Réponse illisible." };
      const text = clean(o.text, cfg.maxLength + 1);
      if (!text) return cfg.required ? { error: "Écris une réponse." } : { ok: null };
      if (text.length > cfg.maxLength) return { error: `Ta réponse dépasse ${cfg.maxLength} caractères.` };
      return { ok: { text } };
    }
  }
}

/**
 * Noms de lauréats lisibles : « A », « A et B », « A, B et C ». Si un nom est déjà composé
 * (duo « X et Y »), les noms sont séparés par « · » pour ne pas mélanger les duos.
 */
export function joinNames(xs: string[]): string {
  const t = xs.map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  if (t.length < 2) return t[0] ?? "";
  if (t.some((x) => / et |,/.test(x))) return t.join(" · ");
  return `${t.slice(0, -1).join(", ")} et ${t[t.length - 1]}`;
}
