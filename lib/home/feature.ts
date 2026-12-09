// Assemblage de la une de l'accueil (serveur) : événement en cours, aperçu des Awards quand
// l'événement les concerne, Otaku mis à l'honneur. Aucune donnée inventée : catégories et
// échéances viennent de la base des Awards, le tenant du titre et le Hall des fiches.
import type { Member } from "../../data/members";
import { publicAwards } from "../awards/server";
import { hallOfFame } from "../awards/hall";
import { titleHolder } from "../awards/lineage";
import { toAwardsMember } from "../awards/members";
import { editionInk } from "../awards/seal";
import type { PublicAwards } from "../awards/public";
import { activeEvent, parisDay, spotlightFor, type HomeEvent, type Spotlight } from "./events";
import { publicHome } from "./store";

export interface TeaserFace { id: number; name: string; accent: string; anime: string | null; real: string | null; animePos: string; realPos: string; animeZoom: number; realZoom: number }
export interface AwardsTeaser {
  year: number;
  accent: string;
  posterUrl: string | null;
  edition: PublicAwards["edition"];
  anyOpen: boolean;
  nomineesShown: boolean;
  categories: { slug: string; title: string; emblem: string }[];
  holder: { year: number | null; href: string; faces: TeaserFace[] } | null;
  hall: { count: number; since: number | null; members: number };
}
export interface HomeFeature { event: HomeEvent | null; awards: AwardsTeaser | null; spotlight: Spotlight | null }

const faceOf = (m: Member): TeaserFace => {
  const a = toAwardsMember(m);
  return { id: a.id, name: a.name, accent: a.accent, anime: a.anime, real: a.real, animePos: a.animePos, realPos: a.realPos, animeZoom: a.animeZoom, realZoom: a.realZoom };
};

async function awardsTeaser(members: Member[], event: HomeEvent): Promise<AwardsTeaser> {
  const data = await publicAwards(null).catch(() => null);
  const e = data?.edition ?? null;
  const year = e?.year ?? Number(/\b20\d{2}\b/.exec(event.title)?.[0] ?? new Date().getFullYear());
  const awards = members.map(toAwardsMember);
  const hall = hallOfFame(awards.map((m) => ({ id: m.id, name: m.name, first: m.first, alias: m.alias, awards: m.awards })));
  const holder = titleHolder("Ballon d'Or", hall, year);
  const byId = new Map(members.map((m) => [m.id, m]));
  const years = hall.map((h) => h.year).filter((y): y is number => y != null);
  const cats = data?.categories ?? [];
  return {
    year,
    accent: e?.accent && e.accent !== "#d9b45a" ? e.accent : event.accent || editionInk(year).color,
    posterUrl: event.imageUrl ?? e?.posterUrl ?? null,
    edition: e,
    anyOpen: cats.some((c) => c.open),
    nomineesShown: cats.some((c) => c.nominees && c.nominees.length > 0),
    categories: cats.map((c) => ({ slug: c.slug, title: c.title, emblem: c.emblem })),
    holder: holder ? {
      year: holder.year,
      href: holder.memberIds.length === 1 ? `/membres/${holder.memberIds[0]}` : "/awards#hall",
      faces: holder.memberIds.map((id) => byId.get(id)).filter((m): m is Member => !!m).map(faceOf),
    } : null,
    hall: { count: hall.length, since: years.length ? Math.min(...years) : null, members: new Set(hall.flatMap((h) => h.memberIds)).size },
  };
}

export async function homeFeature(members: Member[], now = Date.now()): Promise<HomeFeature> {
  const { events, plans } = await publicHome();
  const event = activeEvent(events, now);
  const spotlight = spotlightFor(parisDay(now), members, plans);
  const awards = event?.kind === "awards" ? await awardsTeaser(members, event).catch(() => null) : null;
  return { event, awards, spotlight };
}
