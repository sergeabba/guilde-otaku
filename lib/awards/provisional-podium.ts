import type { Tally } from "./tally";
import { podiumFromRows, podiumPlaces } from "./podium";

export function provisionalPodium(tally: Tally) {
  const rows = tally.rows.filter(
    r => Number(r.votes) > 0 || Number(r.points) > 0
  );

  const leaders = tally.leaders.filter(
    key => rows.some(r => r.key === key)
  );

  if (!leaders.length) return [];

  return [
    { place: 1, keys: leaders },
    ...podiumPlaces(podiumFromRows(rows, leaders)),
  ].map(group => ({
    place: group.place,
    rows: group.keys.flatMap(
      key => rows.filter(r => r.key === key)
    ),
  })).filter(group => group.rows.length);
}
