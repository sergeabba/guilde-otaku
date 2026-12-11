// Logo de l'œuvre d'origine du personnage du portrait anime d'un membre.
// À ne pas confondre avec le logo de l'anime associé au grade (app/config/ranks.ts,
// rankLogos) ni avec l'emblème original du grade de la Guilde (RANK_GLYPHS).
// Ordre : série choisie dans l'admin, sinon liste par défaut (data/portrait-series.json,
// portraits identifiés avant la refonte), sinon rien.
// Fichier : copie locale (public/series-logos, PNG transparent rogné, data/series-logos.json),
// sinon /api/series-logo (TMDB). La copie locale reste servie si TMDB est indisponible.
import defaults from "../data/portrait-series.json";
import localLogos from "../data/series-logos.json";
import { TMDB_REF, type AnimeSeries, type MemberExtras } from "./member-extras";

// `logo` : logo TMDB imposé (chemin « /xxx.png »), quand le logo choisi automatiquement
// ne convient pas (ex. Devil May Cry : lettrage des jeux plutôt que celui de la série).
const DEFAULTS = defaults as Record<string, AnimeSeries & { character?: string; logo?: string }>;
const LOCAL = localLogos as Record<string, { w: number; h: number }>;
const LOGO_PATH = /^\/[A-Za-z0-9]{10,40}\.(png|svg)$/;

type WithSeries = { id: number; extras?: MemberExtras | null };

export function portraitSeries(m: WithSeries): AnimeSeries | null {
  const s = m.extras?.animeSeries ?? DEFAULTS[String(m.id)];
  return s && TMDB_REF.test(s.tmdb) ? { title: s.title, tmdb: s.tmdb } : null;
}

/** Nom du personnage incarné : saisi dans l'admin, sinon liste par défaut si la série est la même. */
export function portraitCharacter(m: WithSeries): string | null {
  const chosen = m.extras?.animeSeries;
  if (chosen?.character) return chosen.character;
  const d = DEFAULTS[String(m.id)];
  if (!d?.character) return null;
  return !chosen || chosen.tmdb === d.tmdb ? d.character : null;
}

/** Copie locale du logo d'une série (chemin public, dimensions), ou null. */
export function localSeriesLogo(tmdb: string): { src: string; w: number; h: number } | null {
  const l = LOCAL[tmdb];
  return l ? { src: `/series-logos/${tmdb.replace(":", "-")}.png`, w: l.w, h: l.h } : null;
}

/** Adresse du logo de l'œuvre d'origine, ou null si la série n'est pas connue. */
export const seriesLogoSrc = (m: WithSeries) => {
  const s = portraitSeries(m);
  if (!s) return null;
  const local = localSeriesLogo(s.tmdb);
  if (local) return local.src;
  const forced = !m.extras?.animeSeries ? DEFAULTS[String(m.id)]?.logo : undefined;
  return forced && LOGO_PATH.test(forced) ? `https://image.tmdb.org/t/p/w500${forced}` : `/api/series-logo?tmdb=${s.tmdb}`;
};

/** Œuvre d'origine complète (titre, logo, proportions) pour l'affichage. */
export function seriesOrigin(m: WithSeries): { title: string; src: string; w: number; h: number } | null {
  const s = portraitSeries(m);
  const src = seriesLogoSrc(m);
  if (!s || !src) return null;
  const local = localSeriesLogo(s.tmdb);
  return { title: s.title, src, w: local?.w ?? 500, h: local?.h ?? 200 };
}
