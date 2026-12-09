// Filiation entre une catégorie et les distinctions historiques des fiches : « Surcoté de
// l'année » (catégorie) et « SURCOTÉ 2025 » (fiche) désignent la même distinction. Sert à
// afficher les précédents lauréats d'une catégorie et le tenant du titre, sans rien inventer :
// seules les distinctions réellement inscrites sur les fiches sont rapprochées.
import { awardFamily, type HallEntry } from "./hall";

/** Clé de famille indépendante de l'année, du genre et des formules (« de l'année », « meilleure »). */
export function lineageKey(title: string): string {
  return awardFamily(title)
    .replace(/\bavec\b.*$/, "")
    .replace(/\bdes otaku awards\b/, "")
    .replace(/\bde l'annee\b/g, "")
    .replace(/\bmeilleure?s?\b/g, "")
    .replace(/\bsous cotee?\b/g, "sous cote")
    .replace(/\bsurcotee?\b/g, "surcote")
    .replace(/\banimat(rice|eur)s?\b/g, "animation")
    .replace(/\s+/g, " ")
    .trim();
}

/** Précédents lauréats d'une catégorie, du plus récent au plus ancien. */
export function lineageOf(categoryTitle: string, hall: HallEntry[], beforeYear?: number): HallEntry[] {
  const k = lineageKey(categoryTitle);
  if (!k) return [];
  return hall
    .filter((h) => lineageKey(h.title) === k && (beforeYear == null || h.year == null || h.year < beforeYear))
    .sort((a, b) => (b.year ?? -1) - (a.year ?? -1));
}

/** Tenant du titre : le lauréat daté le plus récent de la distinction, s'il existe. */
export function titleHolder(title: string, hall: HallEntry[], beforeYear?: number): HallEntry | null {
  return lineageOf(title, hall, beforeYear).find((h) => h.year != null) ?? null;
}
