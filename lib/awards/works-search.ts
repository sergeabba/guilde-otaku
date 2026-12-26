// Recherche dynamique Anime/Manga pour les votants des Awards.
// Priorité : AniList GraphQL (renvoie aussi idMal pour la correspondance inter-fournisseurs).
// Secours : Jikan / MyAnimeList API v4 si AniList est indisponible, limité ou vide.
// Aucun appel côté client vers les API externes : tout passe par le serveur avec cache et garde-fous.
import { hasJapanese } from "../member-extras";
import type { WorkKind } from "../works/types";

export type VoterWorkProvider = "anilist" | "jikan" | "tmdb" | "mangadex" | "manual";

export interface VoterWorkResult {
  canonicalKey: string;
  provider: "anilist" | "jikan";
  externalId: string;
  crossIds: { anilistId?: number; malId?: number };
  kind: WorkKind;
  format: string;
  title: string;
  altTitle?: string;
  altTitles: string[];
  coverUrl: string | null;
  year: number | null;
  siteUrl: string;
}

export class VoterWorkSearchError extends Error {
  constructor(message: string, readonly status = 502) { super(message); }
}

const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE = 300;
const cache = new Map<string, { at: number; results: VoterWorkResult[] }>();

const clean = (s?: string | null) => (s ? s.replace(/\s+/g, " ").trim() : "");
const latin = (s?: string | null) => {
  const c = clean(s);
  return c && !hasJapanese(c) ? c : "";
};

const FORMAT_FR: Record<string, string> = {
  TV: "Série anime",
  TV_SHORT: "Série courte",
  MOVIE: "Film d'animation",
  SPECIAL: "Épisode spécial",
  OVA: "OVA",
  ONA: "ONA",
  MUSIC: "Clip musical",
  MANGA: "Manga",
  NOVEL: "Light Novel",
  ONE_SHOT: "One-shot",
};

const ANILIST_QUERY = `
query ($search: String!, $type: MediaType!) {
  Page(page: 1, perPage: 10) {
    media(search: $search, type: $type, isAdult: false, sort: [SEARCH_MATCH, POPULARITY_DESC]) {
      id
      idMal
      type
      format
      title { romaji english native }
      synonyms
      coverImage { large medium }
      seasonYear
      startDate { year }
      siteUrl
    }
  }
}`;

interface AniListMedia {
  id: number;
  idMal?: number | null;
  type: "ANIME" | "MANGA";
  format?: string | null;
  title?: { romaji?: string | null; english?: string | null; native?: string | null } | null;
  synonyms?: (string | null)[] | null;
  coverImage?: { large?: string | null; medium?: string | null } | null;
  seasonYear?: number | null;
  startDate?: { year?: number | null } | null;
  siteUrl?: string | null;
}

export function mapAniListMedia(m: AniListMedia, kind: WorkKind): VoterWorkResult | null {
  const romaji = latin(m.title?.romaji);
  const english = latin(m.title?.english);
  const native = clean(m.title?.native);
  const syns = (m.synonyms ?? []).map((x) => clean(x)).filter(Boolean);
  const firstLatinSyn = syns.find((x) => !hasJapanese(x)) ?? "";
  const title = romaji || english || firstLatinSyn || native;
  if (!title) return null;

  const altCandidates = [english, romaji, ...syns].filter((x) => x && x.toLowerCase() !== title.toLowerCase());
  const altTitles = [...new Set(altCandidates)].slice(0, 6);
  const altTitle = altTitles.find((x) => !hasJapanese(x)) ?? altTitles[0];
  const year = m.seasonYear ?? m.startDate?.year ?? null;
  const crossIds: { anilistId?: number; malId?: number } = { anilistId: m.id };
  if (typeof m.idMal === "number" && Number.isInteger(m.idMal) && m.idMal > 0) crossIds.malId = m.idMal;

  return {
    canonicalKey: `al:${m.id}`,
    provider: "anilist",
    externalId: String(m.id),
    crossIds,
    kind,
    format: (m.format && FORMAT_FR[m.format]) || (kind === "ANIME" ? "Anime" : "Manga"),
    title,
    ...(altTitle ? { altTitle } : {}),
    altTitles,
    coverUrl: m.coverImage?.large ?? m.coverImage?.medium ?? null,
    year: typeof year === "number" && year > 1900 ? year : null,
    siteUrl: m.siteUrl || `https://anilist.co/${kind.toLowerCase()}/${m.id}`,
  };
}

async function searchAniList(query: string, kind: WorkKind): Promise<VoterWorkResult[]> {
  const res = await fetch("https://graphql.anilist.co", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ query: ANILIST_QUERY, variables: { search: query, type: kind } }),
    signal: AbortSignal.timeout(6500),
  });
  if (res.status === 429) throw new VoterWorkSearchError("AniList limite les recherches.", 429);
  if (!res.ok) throw new VoterWorkSearchError(`AniList indisponible (${res.status}).`, 502);
  const json = (await res.json()) as { data?: { Page?: { media?: AniListMedia[] } }; errors?: unknown[] };
  if (json.errors?.length && !json.data?.Page?.media) throw new VoterWorkSearchError("AniList a refusé la requête.", 502);
  const list = json.data?.Page?.media ?? [];
  return list.map((m) => mapAniListMedia(m, kind)).filter((x): x is VoterWorkResult => !!x).slice(0, 10);
}

interface JikanItem {
  mal_id: number;
  type?: string | null;
  title?: string | null;
  title_english?: string | null;
  title_japanese?: string | null;
  titles?: { type?: string; title?: string }[] | null;
  images?: { jpg?: { large_image_url?: string | null; image_url?: string | null } } | null;
  year?: number | null;
  aired?: { prop?: { from?: { year?: number | null } } } | null;
  published?: { prop?: { from?: { year?: number | null } } } | null;
  url?: string | null;
}

const JIKAN_FORMAT: Record<string, string> = {
  TV: "Série anime",
  Movie: "Film d'animation",
  OVA: "OVA",
  ONA: "ONA",
  Special: "Épisode spécial",
  Manga: "Manga",
  "Light Novel": "Light Novel",
  "One-shot": "One-shot",
  Manhwa: "Manhwa",
  Manhua: "Manhua",
};

export function mapJikanItem(item: JikanItem, kind: WorkKind): VoterWorkResult | null {
  const main = clean(item.title);
  const en = latin(item.title_english);
  const title = main || en;
  if (!title) return null;
  const extra = (item.titles ?? []).map((t) => clean(t.title)).filter(Boolean);
  const altTitles = [...new Set([en, main, ...extra].filter((x) => x && x.toLowerCase() !== title.toLowerCase()))].slice(0, 6);
  const altTitle = altTitles.find((x) => !hasJapanese(x)) ?? altTitles[0];
  const year = item.year ?? item.aired?.prop?.from?.year ?? item.published?.prop?.from?.year ?? null;

  return {
    canonicalKey: `mal:${item.mal_id}`,
    provider: "jikan",
    externalId: String(item.mal_id),
    crossIds: { malId: item.mal_id },
    kind,
    format: (item.type && JIKAN_FORMAT[item.type]) || (kind === "ANIME" ? "Anime" : "Manga"),
    title,
    ...(altTitle ? { altTitle } : {}),
    altTitles,
    coverUrl: item.images?.jpg?.large_image_url ?? item.images?.jpg?.image_url ?? null,
    year: typeof year === "number" && year > 1900 ? year : null,
    siteUrl: item.url || `https://myanimelist.net/${kind.toLowerCase()}/${item.mal_id}`,
  };
}

let lastJikan = 0;
async function searchJikan(query: string, kind: WorkKind): Promise<VoterWorkResult[]> {
  // Jikan v4 : max 3 requêtes/seconde, espacement minimal de 350 ms.
  const wait = Math.max(0, lastJikan + 350 - Date.now());
  lastJikan = Date.now() + wait;
  if (wait) await new Promise((r) => setTimeout(r, wait));
  const path = kind === "ANIME" ? "anime" : "manga";
  const res = await fetch(`https://api.jikan.moe/v4/${path}?q=${encodeURIComponent(query)}&limit=10&sfw=true`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(7000),
  });
  if (res.status === 429) throw new VoterWorkSearchError("MyAnimeList limite les recherches : réessaie dans un instant.", 429);
  if (!res.ok) throw new VoterWorkSearchError(`Jikan indisponible (${res.status}).`, 502);
  const json = (await res.json()) as { data?: JikanItem[] };
  return (json.data ?? []).map((x) => mapJikanItem(x, kind)).filter((x): x is VoterWorkResult => !!x).slice(0, 10);
}

/** Recherche d'œuvres côté votant : AniList en priorité, Jikan/MAL en secours. */
export async function searchVoterWorks(query: string, kind: WorkKind): Promise<{ results: VoterWorkResult[]; provider: "anilist" | "jikan" | "cache" }> {
  const q = clean(query).slice(0, 100);
  if (q.length < 2) throw new VoterWorkSearchError("Tape au moins deux caractères.", 400);
  const key = `${kind}:${q.toLowerCase()}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return { results: hit.results, provider: "cache" };

  let anilistErr: unknown = null;
  try {
    const al = await searchAniList(q, kind);
    if (al.length > 0) {
      cache.set(key, { at: Date.now(), results: al });
      if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value!);
      return { results: al, provider: "anilist" };
    }
  } catch (err) {
    anilistErr = err;
  }

  try {
    const jk = await searchJikan(q, kind);
    cache.set(key, { at: Date.now(), results: jk });
    if (cache.size > MAX_CACHE) cache.delete(cache.keys().next().value!);
    return { results: jk, provider: "jikan" };
  } catch (jikanErr) {
    if (anilistErr instanceof VoterWorkSearchError && anilistErr.status === 429) throw anilistErr;
    if (jikanErr instanceof VoterWorkSearchError) throw jikanErr;
    throw new VoterWorkSearchError("Les catalogues AniList et MyAnimeList sont momentanément indisponibles : utilise la saisie manuelle.", 503);
  }
}

export function clearVoterWorkSearchCache() {
  cache.clear();
}
