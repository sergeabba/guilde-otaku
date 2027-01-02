// Modèles d'affiches du studio provisoire et du mode simulation. Module pur exécuté dans le
// navigateur du propriétaire : il lit le décompte déjà affiché, ne publie et n'écrit rien.
import type { Member } from "../../../data/members";
import type { Category, Nominee } from "../types";
import type { Tally } from "../tally";
import { provisionalPodium } from "../provisional-podium";
import { objectPosition } from "../../member-extras";
import { buildModel, resolveStyle, winnerKicker, type Composition, type Entry, type Media, type Place, type PosterModel, type StyleChoice } from "./model";

export type Face = "anime" | "real" | "both";
export interface Snapshot { edition: { year: number }; categories: { category: Category; tally: Tally }[]; nominees: Nominee[] }
export interface Options { composition: Composition; style: StyleChoice; face: Face; votes: boolean; pct: boolean }
export interface StudioPoster { id: number; title: string; model: PosterModel | null }

const safe = (x: unknown) => (typeof x === "string" && /^(https:\/\/|\/(?!\/))/.test(x) ? x : null);
const pos = (s: string) => { const m = /([\d.]+)%\s+([\d.]+)%/.exec(s); return m ? { fx: +m[1], fy: +m[2] } : { fx: 50, fy: 20 }; };

export function mediaFor(members: Map<number, Member>, ids: number[], image: unknown, face: Face): Media[] {
  const out: Media[] = [];
  for (const id of ids.slice(0, 4)) {
    const m = members.get(id);
    if (!m) continue;
    const anime = safe(m.animeChar), real = safe(m.photo);
    const a = anime ? { src: anime, kind: "portrait" as const, ...pos(objectPosition(m.extras?.animeFocus, "50% 18%")), zoom: 1 } : null;
    const r = real ? { src: real, kind: "portrait" as const, ...pos(objectPosition(m.extras?.photoFocus, "50% 22%")), zoom: 1 } : null;
    for (const p of face === "both" ? [a, r] : [face === "real" ? r ?? a : a ?? r]) if (p) out.push(p);
  }
  const cover = safe(image);
  if (!out.length && cover) out.push({ src: cover, kind: "cover", fx: 50, fy: 50, zoom: 1 });
  return out;
}

const eligible = (d: Snapshot) => d.categories.filter(({ category }) => !category.config?.honorary && category.kind !== "free");

export function provisionalPosters(data: Snapshot, members: Member[], o: Options): StudioPoster[] {
  const directory = new Map(members.map((m) => [m.id, m]));
  const nominees = new Map((data.nominees ?? []).map((n) => [n.id, n]));
  return eligible(data).map(({ category, tally }) => {
    let collective = false;
    const places: Place[] = provisionalPodium(tally).map((group) => ({
      place: group.place,
      entries: group.rows.map((row): Entry => {
        const ids = row.key.startsWith("n:") ? [Number(row.key.slice(2))] : [];
        const selected = ids.flatMap((id) => nominees.get(id) ?? []);
        const memberIds = selected.length ? selected.flatMap((n) => n.memberIds) : row.memberIds ?? [];
        if (group.place === 1 && group.rows.length === 1 && memberIds.length > 1) collective = true;
        return {
          name: row.label,
          media: mediaFor(directory, memberIds, row.imageUrl ?? selected[0]?.imageUrl, o.face),
          stats: [o.votes ? `${Number(row.votes) || 0} voix` : "", o.pct && typeof row.pct === "number" ? `${row.pct.toLocaleString("fr-FR")} %` : ""].filter(Boolean).join("  ·  ") || undefined,
        };
      }),
    }));
    return {
      id: category.id, title: category.title,
      model: places.length ? buildModel({
        composition: o.composition, style: resolveStyle(o.style, category.title), category: category.title, year: data.edition.year,
        kicker: winnerKicker(places.find((p) => p.place === 1)?.entries ?? [], collective), status: "provisoire", places,
      }) : null,
    };
  });
}

/** Simulation : candidats et chiffres entièrement fictifs, sans aucune donnée du scrutin. */
export function simulationPosters(data: Snapshot, o: Options): StudioPoster[] {
  const fake = (name: string, votes: number, pct: number): Entry => ({
    name, media: [],
    stats: [o.votes ? `${votes} voix` : "", o.pct ? `${pct.toLocaleString("fr-FR")} %` : ""].filter(Boolean).join("  ·  ") || undefined,
  });
  return eligible(data).map(({ category }) => ({
    id: category.id, title: category.title,
    model: buildModel({
      composition: o.composition, style: resolveStyle(o.style, category.title), category: category.title, year: data.edition.year,
      kicker: "Lauréat", status: "simulation",
      places: [
        { place: 1, entries: [fake("Candidat fictif A", 45, 56.3)] },
        { place: 2, entries: [fake("Candidat fictif B", 25, 31.3)] },
        { place: 3, entries: [fake("Candidat fictif C", 10, 12.4)] },
      ],
    }),
  }));
}
