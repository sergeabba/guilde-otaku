// Données des prototypes All Stars (développement seulement). Tout vient des fiches réelles,
// lues sans aucune écriture : aucune donnée inventée, aucune modification. Module serveur.
import { GENERATIONS, studioMembers, isoWeek, coverStar, nextBirthdays, FR_MONTHS, type StudioMember } from "../../../lib/studio-data";
import { cutoutFor } from "../../../lib/cutout";
import { rankLogos } from "../../config/ranks";
import { getAnimeSong, todayIndex } from "../../../lib/anime-song";
import { GRADE_SLUG, isPrestige, materialOf, roman, tierOf } from "../../../lib/guilde-materials";
import type { PowerScenes } from "../../../lib/member-extras";
import { RANK_POINTS } from "../../components/guilde/CercleMagique";
import { logoTone, type LogoTone } from "./logo-tone";

/** Membres du prototype : les six demandés par le brief, puis un par grade restant
 *  (Ordre Céleste, Vieux Briscard, Futurs Espoirs, Fantôme), avec et sans détourage. */
export const CAST_IDS = [4, 1, 3, 27, 61, 40, 24, 34, 35, 32];

export interface ASMember {
  id: number; name: string; first: string; rank: string; romaji: string; accent: string;
  /** Numéro officiel du membre : son identifiant, comme partout sur le site (N°003). */
  no: number;
  anime: string | null; animePos: string; real: string | null; realPos: string;
  /** Zoom du recadrage réglé dans l'admin (1 = aucun), appliqué autour du point focal. */
  animeZoom: number; realZoom: number;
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
  /** Ajouts D : alias réel, territoire, génération, monde (slug du grade), matière, prestige. */
  alias: string | null;
  domaine: { nom: string; sens: string; effet: string } | null;
  generation: string; world: string; material: string; prestige: boolean; roman: string;
  awardsFull: { title: string; year?: number; description?: string }[];
  /** Ajouts D.2 : scènes de pouvoir réglées dans l'admin, titres de musique, tonalité des
   *  logos (clair = posé sur une plaque d'encre), finition de carte, branches de la rosace. */
  powerScenes: PowerScenes | null;
  tracks: { title: string; artist: string | null; provider: string }[];
  seriesTone: LogoTone; rankTone: LogoTone;
  finish: "standard" | "premium" | "prestige";
  points: number;
  mat: { fr1: string; fr2: string; paper: string; liner: string | null; tex: string };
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

/** Finition de la carte, tirée des familles de tenue existantes (tierOf) : or = prestige,
 *  astre = premium, brume et mage = standard. Aucun grade nouveau. */
const FINISH: Record<string, ASMember["finish"]> = { or: "prestige", astre: "premium" };

async function toAS(m: StudioMember, no: number): Promise<ASMember> {
  const c = cutoutFor(m.anime);
  const rankLogo = rankLogos[m.rank as keyof typeof rankLogos] ?? null;
  const mat = materialOf(m.rank);
  const [seriesTone, rankTone] = await Promise.all([logoTone(m.series?.logo ?? null), logoTone(rankLogo)]);
  return {
    id: m.id, name: m.name, first: m.first, rank: m.rank, romaji: m.romaji, accent: m.accent, no,
    anime: m.anime, animePos: m.animePos, real: m.real, realPos: m.realPos,
    animeZoom: m.animeZoom ?? 1, realZoom: m.realZoom ?? 1,
    cut: c ? { src: c.src, w: c.w, h: c.h, box: c.box } : null,
    rankLogo,
    lede: m.lede, bio: m.bio, country: m.country, birthday: m.birthday,
    stats: m.stats, bankai: m.bankai, special: m.special,
    awards: m.awards.map((a) => ({ title: a.title, year: a.year })),
    works: m.works.map((w) => ({ title: w.title, cover: w.cover, year: w.year, kind: w.kind })),
    series: m.series, music: m.music.length,
    alias: m.alias, domaine: m.domaine, generation: GENERATIONS.find((g) => g.id === m.generation)?.label ?? "",
    world: GRADE_SLUG[m.rank] ?? "mage", material: materialOf(m.rank).label, prestige: isPrestige(m.rank), roman: roman(m.id),
    awardsFull: m.awards.map((a) => ({ title: a.title, year: a.year, description: a.description })),
    powerScenes: m.powerScenes ?? null,
    tracks: m.music.map((t) => ({ title: t.title ?? "Titre sans nom", artist: t.artist ?? null, provider: t.provider })),
    seriesTone, rankTone,
    finish: FINISH[tierOf(m.rank)] ?? "standard",
    points: RANK_POINTS[m.rank] ?? 6,
    mat: { fr1: mat.fr1, fr2: mat.fr2, paper: mat.paper, liner: mat.liner ?? null, tex: mat.tex },
  };
}

/** `allGrades` : complète la distribution avec le premier membre de chaque grade absent
 *  (Ex Monarque, Revenant...), pour vérifier toutes les finitions. */
export async function allStarsData(opts: { allGrades?: boolean } = {}): Promise<ASData> {
  const all = await studioMembers();
  const cast = CAST_IDS.map((id) => all.find((m) => m.id === id)).filter((m): m is StudioMember => !!m);
  if (opts.allGrades) {
    for (const m of [...all].sort((a, b) => a.id - b.id)) if (!cast.some((c) => c.rank === m.rank)) cast.push(m);
  }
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
  if (bday) used.add(bday.m.id);
  const cine = best((m) => m.works.filter((w) => w.kind === "Anime").length);
  const films = cine.works.filter((w) => w.kind === "Anime").length;
  const starM = cast.find((m) => m.id === star)!;
  const entries: ASEntry[] = [
    { id: "annuaire", label: "Annuaire", href: "/#annuaire", host: star, why: `${starM.first} est le membre de la semaine` },
    { id: "wanted", label: "Wanted", href: "/wanted", host: titre.id, why: `${titre.awards.length} distinctions au palmarès` },
    { id: "teams", label: "Teams", href: "/teams", host: vif.id, why: `Vitesse ${vif.stats?.vitesse ?? "?"}` },
    { id: "jeux", label: "Jeux", href: "/jeux", host: tech.id, why: `Technique ${tech.stats?.technique ?? "?"}` },
    { id: "fighters", label: "Fighters", href: "/fighters", host: fort.id, why: `Force ${fort.stats?.force ?? "?"}` },
    { id: "bibliotheque", label: "Bibliothèque", href: "/bibliotheque", host: lecteur.id, why: `${lecteur.works.length} séries favorites` },
    { id: "birthdays", label: "Anniversaires", href: "/birthdays", host: bday?.m.id ?? star, why: bday ? (bday.days === 0 ? "C'est son anniversaire" : `Anniversaire dans ${bday.days} jours`) : "Prochain anniversaire" },
    { id: "cinema", label: "Cinéma", href: "/cinema", host: cine.id, why: films ? `${films} anime${films > 1 ? "s" : ""} parmi ses favoris` : "La salle de la Guilde" },
  ];
  const s = await getAnimeSong(todayIndex()).catch(() => null);
  return {
    cast: await Promise.all(cast.map((m) => toAS(m, m.id))),
    star, week, year,
    dateLabel: `${monday.getDate()} ${FR_MONTHS[monday.getMonth()]} ${monday.getFullYear()}`,
    entries,
    song: s ? { title: s.title, artist: s.artist, anime: s.anime, kind: s.kind, year: s.year, cover: s.cover, index: s.index } : null,
    total: all.length,
  };
}
