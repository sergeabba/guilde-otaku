// Données des prototypes All Stars (développement seulement). Tout vient des fiches réelles,
// lues sans aucune écriture : aucune donnée inventée, aucune modification. Module serveur.
import { studioMembers, isoWeek, coverStar, nextBirthdays, FR_MONTHS, type StudioMember } from "../../../lib/studio-data";
import { cutoutFor } from "../../../lib/cutout";
import { rankLogos } from "../../config/ranks";
import { getAnimeSong, todayIndex } from "../../../lib/anime-song";

/** Les six membres demandés par le brief, dans l'ordre du roster. */
export const CAST_IDS = [4, 1, 3, 27, 61, 40];

export interface ASMember {
  id: number; name: string; first: string; rank: string; romaji: string; accent: string;
  /** Rang dans la Guilde, compté sur l'ordre des grades (pas un faux numéro). */
  no: number;
  anime: string | null; animePos: string; real: string | null; realPos: string;
  cut: { src: string; w: number; h: number; box: [number, number, number, number] } | null;
  rankLogo: string | null;
  lede: string; bio: string; country: string | null; birthday: string | null;
  stats: { force: number; vitesse: number; technique: number } | null;
  bankai: { nom: string; sens: string; effet: string } | null;
  special: { name: string; effect: string } | null;
  awards: { title: string; year?: number }[];
  works: { title: string; cover: string | null; year: number | null; kind: string }[];
  series: { title: string; logo: string | null } | null;
  music: number;
}

export interface ASEntry { id: string; label: string; href: string; host: number; why: string }

export interface ASData {
  cast: ASMember[];
  star: number;
  week: number; year: number; dateLabel: string;
  entries: ASEntry[];
  song: { title: string; artist: string; anime: string; kind: string; year: number; cover: string | null; index: number } | null;
  total: number;
}

function toAS(m: StudioMember, no: number): ASMember {
  const c = cutoutFor(m.anime);
  return {
    id: m.id, name: m.name, first: m.first, rank: m.rank, romaji: m.romaji, accent: m.accent, no,
    anime: m.anime, animePos: m.animePos, real: m.real, realPos: m.realPos,
    cut: c ? { src: c.src, w: c.w, h: c.h, box: c.box } : null,
    rankLogo: rankLogos[m.rank as keyof typeof rankLogos] ?? null,
    lede: m.lede, bio: m.bio, country: m.country, birthday: m.birthday,
    stats: m.stats, bankai: m.bankai, special: m.special,
    awards: m.awards.map((a) => ({ title: a.title, year: a.year })),
    works: m.works.map((w) => ({ title: w.title, cover: w.cover, year: w.year, kind: w.kind })),
    series: m.series, music: m.music.length,
  };
}

export async function allStarsData(): Promise<ASData> {
  const all = await studioMembers();
  const order = new Map(all.map((m, i) => [m.id, i + 1]));
  const cast = CAST_IDS.map((id) => all.find((m) => m.id === id)).filter((m): m is StudioMember => !!m);
  const { week, year, monday } = isoWeek();
  const star = coverStar(cast, week, year)?.id ?? cast[0]?.id ?? 0;
  // Hôtes distincts : chaque rubrique est confiée au meilleur membre pas encore pris.
  const used = new Set<number>([star]);
  const best = (f: (m: StudioMember) => number) => {
    const m = [...cast].filter((x) => !used.has(x.id)).sort((a, b) => f(b) - f(a))[0] ?? cast[0];
    used.add(m.id); return m;
  };
  const titre = best((m) => m.awards.length), lecteur = best((m) => m.works.length);
  const vif = best((m) => m.stats?.vitesse ?? 0), tech = best((m) => m.stats?.technique ?? 0), fort = best((m) => m.stats?.force ?? 0);
  const bday = nextBirthdays(cast, new Date(), 6).find((b) => !used.has(b.m.id)) ?? nextBirthdays(cast, new Date(), 1)[0];
  const starM = cast.find((m) => m.id === star)!;
  const entries: ASEntry[] = [
    { id: "annuaire", label: "Annuaire", href: "/#annuaire", host: star, why: `${starM.first} est le membre de la semaine` },
    { id: "wanted", label: "Wanted", href: "/wanted", host: titre.id, why: `${titre.awards.length} distinctions au palmarès` },
    { id: "teams", label: "Teams", href: "/teams", host: vif.id, why: `Vitesse ${vif.stats?.vitesse ?? "?"}` },
    { id: "jeux", label: "Jeux", href: "/jeux", host: tech.id, why: `Technique ${tech.stats?.technique ?? "?"}` },
    { id: "fighters", label: "Fighters", href: "/fighters", host: fort.id, why: `Force ${fort.stats?.force ?? "?"}` },
    { id: "bibliotheque", label: "Bibliothèque", href: "/bibliotheque", host: lecteur.id, why: `${lecteur.works.length} séries favorites` },
    { id: "birthdays", label: "Anniversaires", href: "/birthdays", host: bday?.m.id ?? star, why: bday ? (bday.days === 0 ? "C'est son anniversaire" : `Anniversaire dans ${bday.days} jours`) : "Prochain anniversaire" },
    { id: "cinema", label: "Cinéma", href: "/cinema", host: star, why: "La salle de la Guilde" },
  ];
  const s = await getAnimeSong(todayIndex()).catch(() => null);
  return {
    cast: cast.map((m) => toAS(m, order.get(m.id) ?? 0)),
    star, week, year,
    dateLabel: `${monday.getDate()} ${FR_MONTHS[monday.getMonth()]} ${monday.getFullYear()}`,
    entries,
    song: s ? { title: s.title, artist: s.artist, anime: s.anime, kind: s.kind, year: s.year, cover: s.cover, index: s.index } : null,
    total: all.length,
  };
}
