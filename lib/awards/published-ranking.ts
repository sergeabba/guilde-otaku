import type { Tally } from "./tally";
import { podiumFromRows, podiumPlaces } from "./podium";

/** Le podium historique reste inchangé. Le classement étendu est facultatif. */
export function publishedRankingKeys(
  rows: Tally["rows"],
  winners: string[],
  full: boolean
): string[] {
  const base = podiumFromRows(rows, winners);
  if (!full) return base;

  const used = new Set([
    ...winners,
    ...base.map(k => k.replace(/^[0-9]+:/, ""))
  ]);

  const result = [...base];
  let place = Math.max(1, ...base.map(k => Number(k.split(":")[0])));
  let lastScore: string | null = null;

  for (const row of rows) {
    if (used.has(row.key)) continue;

    const score = `${row.points}:${row.votes}`;

    if (score !== lastScore) {
      place++;
      lastScore = score;
    }

    result.push(`${place}:${row.key}`);
    used.add(row.key);
  }
  return result;
}

/** Lecture des résultats déjà validés, sans accès aux bulletins. */
export function publishedRankingPlaces(entries: string[]) {
  const standard = podiumPlaces(
    entries.filter(k => /^[23]:/.test(k))
  );
  const groups = new Map<number, string[]>();

  for (const entry of entries) {
    const match = /^([0-9]+):(.+)$/.exec(entry);
    if (!match) continue;

    const place = Number(match[1]);
    if (!Number.isSafeInteger(place) || place < 4) continue;

    const keys = groups.get(place) ?? [];
    if (!keys.includes(match[2])) keys.push(match[2]);
    groups.set(place, keys);
  }

  return [
    ...standard,
    ...[...groups.entries()]
      .sort(([a], [b]) => a - b)
      .map(([place, keys]) => ({ place, keys }))
  ];
}
