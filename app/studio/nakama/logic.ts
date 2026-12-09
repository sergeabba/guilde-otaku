// Logique commune (sans rendu) des prototypes NAKAMA : tri et filtres de l'annuaire,
// regroupement du Hall of Fame, choix des membres de test pour les cartes.
import type { HallEntry } from "../../../lib/awards/hall";
import type { ASMember } from "../all-stars/data";
import type { NCData, NCLite } from "./data";

export type Sort = "no" | "nom" | "palmares" | "force";
export const SORTS: { id: Sort; label: string }[] = [
  { id: "no", label: "N°" }, { id: "nom", label: "Nom" }, { id: "palmares", label: "Palmarès" }, { id: "force", label: "Force" },
];

export function rosterView(list: NCLite[], grade: string | null, sort: Sort, q = "") {
  const f = q.trim().toLowerCase();
  const out = list.filter((m) => (!grade || m.rank === grade) && (!f || m.name.toLowerCase().includes(f)));
  const by: Record<Sort, (a: NCLite, b: NCLite) => number> = {
    no: (a, b) => a.id - b.id,
    nom: (a, b) => a.name.localeCompare(b.name, "fr"),
    palmares: (a, b) => b.awards - a.awards || a.id - b.id,
    force: (a, b) => (b.stats?.force ?? -1) - (a.stats?.force ?? -1) || a.id - b.id,
  };
  return out.sort(by[sort]);
}

/** Volumes du Hall of Fame : une année par volume, les distinctions non datées à part. */
export function hallVolumes(hall: HallEntry[]) {
  const map = new Map<number | null, HallEntry[]>();
  for (const e of hall) map.set(e.year, [...(map.get(e.year) ?? []), e]);
  return [...map.entries()].sort((a, b) => (b[0] ?? -1) - (a[0] ?? -1)).map(([year, entries]) => ({ year, entries }));
}

/** Membres les plus distingués : nombre de distinctions réelles où ils figurent. */
export function mostAwarded(hall: HallEntry[], n = 6) {
  const c = new Map<number, number>();
  for (const e of hall) for (const id of e.memberIds) c.set(id, (c.get(id) ?? 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, n).map(([id, count]) => ({ id, count }));
}

/** Cartes à éprouver : le membre choisi, le nom le plus long, le plus de distinctions, et
 *  un membre avec photo réelle (montré en Réel). Tous réels, distincts si possible. */
export function cardCases(data: NCData, sel: ASMember) {
  const rest = data.cast.filter((m) => m.id !== sel.id);
  const longest = [...rest].sort((a, b) => b.name.length - a.name.length)[0];
  const decorated = [...rest].filter((m) => m.id !== longest?.id).sort((a, b) => b.awards.length - a.awards.length)[0];
  const photo = rest.find((m) => m.real && m.id !== longest?.id && m.id !== decorated?.id) ?? rest.find((m) => m.real);
  return [
    { m: sel, why: "Membre choisi", face: "anime" as const },
    longest && { m: longest, why: `Nom le plus long (${longest.name.length} signes)`, face: "anime" as const },
    decorated && { m: decorated, why: `${decorated.awards.length} distinctions`, face: "anime" as const },
    photo && { m: photo, why: "Photo réelle", face: "real" as const },
  ].filter(Boolean) as { m: ASMember; why: string; face: "anime" | "real" }[];
}

/** Exemple de mise en page des nominations : quatre membres réels, sans catégorie officielle
 *  ni résultat (les catégories 2026 seront fournies par l'administrateur). */
export const exampleNominees = (data: NCData) => data.cast.slice(0, 4);

export const daysLabel = (d: number) => (d === 0 ? "aujourd'hui" : d === 1 ? "demain" : `dans ${d} jours`);
