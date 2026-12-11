// Podium d'une catégorie : les places 2 et 3 derrière le ou les lauréats, figées à la validation.
// Module pur (aucun décompte n'est lu ici) : le serveur lui passe les lignes déjà classées,
// l'admin s'en sert pour l'aperçu. Seuls des rangs et des clés sortent, jamais de voix.
//
// Format stocké : "place:clé" (ex. "2:n:12"). Rang olympique : deux ex aequo partagent la place
// et la suivante saute (1, 2, 2, puis plus de 3e place). Une ligne sans voix n'entre jamais.

export const PODIUM_LAST_PLACE = 3;
/** Limite de la colonne en base (cardinalité du tableau). */
export const PODIUM_MAX_ENTRIES = 8;

export interface PodiumRow { key: string; rank: number; votes: number }

/** Places 2 et 3, à partir des lignes du décompte (déjà triées) et des lauréats choisis. */
export function podiumFromRows(rows: readonly PodiumRow[], winnerKeys: readonly string[]): string[] {
  const winners = new Set(winnerKeys);
  const rest = rows.filter((r) => !winners.has(r.key) && r.votes > 0);
  const out: string[] = [];
  let place = winners.size + 1;
  for (let i = 0; i < rest.length && place <= PODIUM_LAST_PLACE; ) {
    const group = rest.slice(i).filter((r, j, a) => r.rank === a[0].rank);
    for (const r of group) out.push(`${place}:${r.key}`);
    place += group.length;
    i += group.length;
  }
  return out.slice(0, PODIUM_MAX_ENTRIES);
}

/** Lecture tolérante : ignore toute entrée mal formée. */
export function parsePodium(entries: readonly string[] | null | undefined): { place: number; key: string }[] {
  const out: { place: number; key: string }[] = [];
  for (const e of entries ?? []) {
    const m = /^([23]):(.+)$/.exec(e);
    if (m) out.push({ place: Number(m[1]), key: m[2] });
  }
  return out.sort((a, b) => a.place - b.place);
}

/** Regroupe par place, dans l'ordre (ex aequo réunis). */
export function podiumPlaces(entries: readonly string[] | null | undefined): { place: number; keys: string[] }[] {
  const by = new Map<number, string[]>();
  for (const { place, key } of parsePodium(entries)) by.set(place, [...(by.get(place) ?? []), key]);
  return [...by.entries()].map(([place, keys]) => ({ place, keys }));
}

export const placeLabel = (p: number) => (p === 1 ? "1re place" : `${p}e place`);
