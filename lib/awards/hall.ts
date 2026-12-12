// Hall of Fame de la Guilde : toutes les distinctions réellement enregistrées dans les fiches
// (extras.awards, sinon l'ancienne colonne `badge`), sans rien inventer.
// - L'intitulé est conservé exactement (casse et accents compris).
// - L'année vient de la fiche ; à défaut, d'une année écrite dans l'intitulé lui-même
//   (« Admin de l'année 2025 ») ; sinon la distinction reste non datée.
// - Une distinction collective réunit les membres choisis à la main dans l'admin (`with`),
//   ou cités par leur nom dans l'intitulé ou la description. Rien n'est déduit d'autre chose.
// - Les doublons (même intitulé, même année, mêmes membres) ne comptent qu'une fois.

import { type ArchiveEntry } from "../../data/awards-archive";
import { getArchive } from "./archive-source";

export interface HallMember { id: number; name: string; first?: string; alias?: string | null; awards: { title: string; year?: number; description?: string; with?: number[] }[] }

export interface HallEntry {
  key: string;
  title: string;
  year: number | null;
  yearFrom: "fiche" | "intitule" | null;
  description: string | null;
  memberIds: number[];
  collective: boolean;
  /** Famille de distinction, pour le filtre (intitulé sans année, en minuscules). */
  family: string;
  /** Récompense issue des archives officielles (type, œuvres, moment, lauréats sans fiche). */
  archive?: {
    id: string; kind: ArchiveEntry["kind"]; group: ArchiveEntry["group"];
    names: string[]; works?: ArchiveEntry["works"]; moment?: string; note?: string;
  };
}

const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const YEAR_IN_TITLE = /\b(19[89]\d|20\d{2})\b/;

/** Famille d'une distinction : l'intitulé sans l'année, normalisé (« Femme de l'année »). */
export function awardFamily(title: string): string {
  return fold(title).replace(YEAR_IN_TITLE, "").replace(/[^a-z0-9']+/g, " ").replace(/\s+/g, " ").trim();
}

function mentions(text: string, m: Pick<HallMember, "name" | "first" | "alias">): boolean {
  const t = ` ${fold(text).replace(/[^a-z0-9]+/g, " ")} `;
  return [m.name, m.first, m.alias].filter((n): n is string => !!n && n.replace(/\W/g, "").length >= 3)
    .some((n) => t.includes(` ${fold(n).replace(/[^a-z0-9]+/g, " ").trim()} `));
}

/** Vrai si une distinction de fiche est une ancienne formulation d'une entrée officielle. */
export function coveredBy(e: ArchiveEntry, a: { title: string; year?: number | null }): boolean {
  const families = new Set([awardFamily(e.category), ...(e.aliases ?? [])]);
  if (!families.has(awardFamily(a.title))) return false;
  const y = a.year ?? (Number(YEAR_IN_TITLE.exec(a.title)?.[1]) || null);
  return y === e.year || (y === null && !!e.replacesUndated);
}

function archiveEntry(e: ArchiveEntry, members: HallMember[]): HallEntry {
  const pub = new Set(members.map((m) => m.id));
  const laureates = e.laureates ?? [];
  const memberIds = laureates.map((l) => l.id).filter((id): id is number => typeof id === "number" && pub.has(id)).sort((a, b) => a - b);
  const names = laureates.filter((l) => typeof l.id !== "number" || !pub.has(l.id)).map((l) => l.name);
  const title = `${e.category} ${e.year}`;
  return {
    key: `archive|${e.id}`, title, year: e.year, yearFrom: "fiche", description: e.note ?? null,
    memberIds, collective: e.kind === "collectif", family: awardFamily(e.category),
    archive: { id: e.id, kind: e.kind, group: e.group, names, works: e.works, moment: e.moment, note: e.note },
  };
}

export function hallOfFame(members: HallMember[], archive: readonly ArchiveEntry[] = getArchive()): HallEntry[] {
  const byKey = new Map<string, HallEntry>();
  for (const m of members) {
    for (const a of m.awards) {
      const title = a.title.trim();
      if (!title) continue;
      const fromTitle = YEAR_IN_TITLE.exec(title);
      const year = a.year ?? (fromTitle ? Number(fromTitle[1]) : null);
      const yearFrom = a.year ? "fiche" : fromTitle ? "intitule" : null;
      const others = a.with?.length
        ? a.with.filter((id) => id !== m.id && members.some((o) => o.id === id))
        : members.filter((o) => o.id !== m.id && mentions(`${title} ${a.description ?? ""}`, o)).map((o) => o.id);
      const ids = [...new Set([m.id, ...others])].sort((x, y) => x - y);
      const family = awardFamily(title);
      // La même distinction collective, saisie sur la fiche de chacun, ne compte qu'une fois.
      const key = `${family}|${year ?? "-"}|${ids.join(",")}`;
      const prev = byKey.get(key);
      if (prev) {
        if (!prev.description && a.description) prev.description = a.description;
        if (prev.yearFrom !== "fiche" && yearFrom === "fiche") prev.yearFrom = "fiche";
        continue;
      }
      byKey.set(key, { key, title, year, yearFrom, description: a.description ?? null, memberIds: ids, collective: ids.length > 1, family });
    }
  }
  // Archives officielles : elles remplacent les anciennes formulations de la même distinction.
  const own = [...byKey.values()].filter((h) => !archive.some((e) => coveredBy(e, h)));
  const all = [...own, ...archive.map((e) => archiveEntry(e, members))];
  // Ordre : année décroissante, non datées à la fin, puis intitulé.
  return all.sort((a, b) => (b.year ?? -1) - (a.year ?? -1) || a.title.localeCompare(b.title, "fr"));
}

/** Années présentes, de la plus récente à la plus ancienne (null = non datées, en dernier). */
export function hallYears(entries: HallEntry[]): (number | null)[] {
  const ys = [...new Set(entries.map((e) => e.year))];
  return ys.sort((a, b) => (b ?? -1) - (a ?? -1));
}

/** Familles de distinctions, avec un intitulé d'exemple pour le filtre. */
export function hallFamilies(entries: HallEntry[]): { family: string; label: string; count: number }[] {
  const out = new Map<string, { family: string; label: string; count: number }>();
  for (const e of entries) {
    const f = out.get(e.family) ?? { family: e.family, label: e.title.replace(YEAR_IN_TITLE, "").replace(/\s+/g, " ").trim(), count: 0 };
    f.count++; out.set(e.family, f);
  }
  return [...out.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "fr"));
}

/**
 * Membres primés plusieurs fois dans un même lot de distinctions (un volume = une année) :
 * « double lauréat », « triple lauréat »... Calculé, jamais saisi.
 */
export function multiWinners(entries: HallEntry[]): { memberId: number; titles: string[] }[] {
  const by = new Map<number, string[]>();
  for (const e of entries) for (const id of e.memberIds) by.set(id, [...(by.get(id) ?? []), e.title]);
  return [...by.entries()].filter(([, t]) => t.length > 1).map(([memberId, titles]) => ({ memberId, titles }))
    .sort((a, b) => b.titles.length - a.titles.length || a.memberId - b.memberId);
}

export const multiLabel = (n: number) => (n === 2 ? "Double lauréat" : n === 3 ? "Triple lauréat" : `${n} fois lauréat`);
