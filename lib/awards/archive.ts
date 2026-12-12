// Application des archives officielles (data/awards-archive.ts) :
// - aux fiches : chaque membre reçoit ses distinctions officielles, les anciennes
//   formulations de la même distinction (même famille, même année) sont remplacées,
//   tout le reste du palmarès est conservé ;
// - au Hall of Fame : une entrée par récompense officielle (les collectives et les
//   co-lauréats ne sont pas dupliqués), y compris œuvres, moments et hommages.
import { type ArchiveEntry } from "../../data/awards-archive";
import { getArchive } from "./archive-source";
import { coveredBy } from "./hall";

export interface ArchiveAward { title: string; year?: number; description?: string; with?: number[] }


export const archiveTitle = (e: ArchiveEntry) => `${e.category} ${e.year}`;

export const covers = coveredBy;

function describe(e: ArchiveEntry, memberId: number): ArchiveAward {
  const others = (e.laureates ?? []).filter((l) => l.id !== memberId);
  const names = others.map((l) => l.name);
  const a: ArchiveAward = { title: archiveTitle(e), year: e.year };
  if (e.kind === "collectif" && others.length) {
    a.description = `Avec ${names.join(" et ")}`;
    const ids = others.map((l) => l.id).filter((x): x is number => typeof x === "number");
    if (ids.length) a.with = ids;
  } else if (e.kind === "co-laureats" && others.length) {
    a.description = `Co-lauréat avec ${names.join(" et ")}`;
  } else if (e.kind === "hommage") {
    a.description = "Hommage annuel de la Guilde";
  }
  if (e.note) a.description = a.description ? `${a.description}. ${e.note}` : e.note;
  return a;
}

/**
 * Palmarès d'un membre après archives : ses distinctions officielles d'abord (année
 * décroissante), puis ses autres distinctions inchangées. Renvoie la même référence
 * si rien ne change.
 */
export function withArchive<T extends ArchiveAward>(memberId: number, awards: T[] | undefined, archive: readonly ArchiveEntry[] = getArchive()): (T | ArchiveAward)[] | undefined {
  const mine = archive.filter((e) => e.laureates?.some((l) => l.id === memberId));
  const list = awards ?? [];
  // Anciennes formulations remplacées (seulement pour les entrées où ce membre est lauréat).
  const kept = list.filter((a) => !mine.some((e) => covers(e, a)));
  if (!mine.length) return awards;
  const official = mine.map((e) => describe(e, memberId)).sort((x, y) => (y.year ?? 0) - (x.year ?? 0));
  return [...official, ...kept];
}

/** Entrées du Hall tirées des archives (membres publics liés, autres cités par leur nom). */
export interface ArchiveHallInfo {
  archiveId: string;
  kind: ArchiveEntry["kind"];
  group: ArchiveEntry["group"];
  /** Lauréats sans fiche publique (nom seulement). */
  names: string[];
  works?: ArchiveEntry["works"];
  moment?: string;
  note?: string;
}
export function archiveFor(year?: number, archive: readonly ArchiveEntry[] = getArchive()): ArchiveEntry[] {
  return archive.filter((e) => year === undefined || e.year === year);
}
