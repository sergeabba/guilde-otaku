// Données des prototypes NAKAMA CROSSOVER (développement et aperçu protégé seulement).
// Tout vient des fiches réelles, en lecture seule : aucune donnée inventée, aucune écriture.
import { allStarsData, type ASData } from "../all-stars/data";
import { studioMembers, byRank, nextBirthdays } from "../../../lib/studio-data";
import { hallOfFame, type HallEntry } from "../../../lib/awards/hall";
import { rankLogos } from "../../config/ranks";

/** Membre de l'annuaire complet, version légère pour la grille. */
export interface NCLite {
  id: number; name: string; first: string; rank: string; accent: string;
  anime: string | null; animePos: string; animeZoom: number;
  real: string | null; realPos: string; realZoom: number;
  series: { title: string; logo: string | null } | null;
  awards: number; generation: string;
  stats: { force: number; vitesse: number; technique: number } | null;
}

export interface NCGrade { rank: string; romaji: string; accent: string; logo: string | null; count: number }

export interface NCData extends ASData {
  roster: NCLite[];
  grades: NCGrade[];
  hall: HallEntry[];
  /** Noms de tous les membres (pour les lauréats du Hall of Fame hors distribution). */
  names: Record<number, { name: string; first: string; accent: string; anime: string | null; animePos: string; real: string | null; realPos: string; rank: string }>;
  birthdays: { id: number; first: string; days: number; date: string }[];
}

export async function ncData(): Promise<NCData> {
  const [base, all] = await Promise.all([allStarsData({ allGrades: true }), studioMembers()]);
  const roster: NCLite[] = [...all].sort((a, b) => a.id - b.id).map((m) => ({
    id: m.id, name: m.name, first: m.first, rank: m.rank, accent: m.accent,
    anime: m.anime, animePos: m.animePos, animeZoom: m.animeZoom ?? 1,
    real: m.real, realPos: m.realPos, realZoom: m.realZoom ?? 1,
    series: m.series, awards: m.awards.length, generation: m.generation, stats: m.stats,
  }));
  const grades = byRank(all).map((g) => ({ rank: g.rank, romaji: g.romaji, accent: g.accent, logo: rankLogos[g.rank as keyof typeof rankLogos] ?? null, count: g.members.length }));
  const hall = hallOfFame(all.map((m) => ({ id: m.id, name: m.name, first: m.first, alias: m.alias, awards: m.awards })));
  const names: NCData["names"] = {};
  for (const m of all) names[m.id] = { name: m.name, first: m.first, accent: m.accent, anime: m.anime, animePos: m.animePos, real: m.real, realPos: m.realPos, rank: m.rank };
  const birthdays = nextBirthdays(all, new Date(), 4).map((b) => ({ id: b.m.id, first: b.m.first, days: b.days, date: b.m.birthday ?? "" }));
  return { ...base, roster, grades, hall, names, birthdays };
}
