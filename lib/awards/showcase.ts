// Vitrine d'une édition passée, tirée uniquement des archives officielles
// (data/awards-archive.ts) : rien n'est calculé à partir de votes, rien n'est inventé.
// - « multiples » : membres récompensés au moins trois fois à titre individuel la même année ;
// - « duo » : la distinction Duo de l'année (candidature collective) ;
// - « familles » : toutes les distinctions de l'année, rangées par famille ;
// - « hommage » : la distinction honorifique (Jaïze d'Or), présentée à part.
import { type ArchiveEntry, type ArchiveGroup, type ArchiveLaureate } from "../../data/awards-archive";
import { getArchive } from "./archive-source";

export const SHOWCASE_GROUPS: readonly Exclude<ArchiveGroup, "hommage">[] = ["majeure", "communaute", "chaos", "relations", "culture"];

export interface ShowcaseMultiple { laureate: ArchiveLaureate & { id: number }; categories: string[] }
export interface EditionShowcase {
  year: number;
  total: number;
  multiples: ShowcaseMultiple[];
  duo: ArchiveEntry | null;
  groups: { group: Exclude<ArchiveGroup, "hommage">; items: ArchiveEntry[] }[];
  hommage: ArchiveEntry[];
}

/** Années présentes dans les archives, de la plus récente à la plus ancienne. */
export function archiveYears(archive: readonly ArchiveEntry[] = getArchive()): number[] {
  return [...new Set(archive.map((e) => e.year))].sort((a, b) => b - a);
}

/**
 * Édition passée à mettre en vitrine : la plus récente des archives qui précède l'édition en
 * cours (ou la plus récente tout court sans édition). `null` si les archives n'en ont pas.
 */
export function showcaseYear(currentYear: number | null, archive: readonly ArchiveEntry[] = getArchive()): number | null {
  const years = archiveYears(archive).filter((y) => currentYear == null || y < currentYear);
  return years[0] ?? null;
}

export function editionShowcase(year: number, archive: readonly ArchiveEntry[] = getArchive()): EditionShowcase | null {
  const all = archive.filter((e) => e.year === year);
  if (!all.length) return null;
  const counts = new Map<number, { laureate: ArchiveLaureate & { id: number }; categories: string[] }>();
  for (const e of all) {
    if (e.kind !== "individuel") continue;
    for (const l of e.laureates ?? []) {
      if (typeof l.id !== "number") continue;
      const c = counts.get(l.id) ?? { laureate: { ...l, id: l.id }, categories: [] };
      c.categories.push(e.category);
      counts.set(l.id, c);
    }
  }
  const multiples = [...counts.values()].filter((c) => c.categories.length >= 3).sort((a, b) => b.categories.length - a.categories.length);
  const duo = all.find((e) => e.kind === "collectif" && /^duo\b/i.test(e.category)) ?? null;
  const groups = SHOWCASE_GROUPS.map((group) => ({ group, items: all.filter((e) => e.group === group) })).filter((g) => g.items.length);
  return { year, total: all.length, multiples, duo, groups, hommage: all.filter((e) => e.group === "hommage") };
}
