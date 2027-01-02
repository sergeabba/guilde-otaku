// Affiches confidentielles des lauréats AVANT la révélation (propriétaire seulement).
// Source : les résultats officiellement validés par le propriétaire (table des résultats), même
// non publiés. Rien n'est écrit : générer une affiche ne publie, ne valide et ne modifie rien.
// Aucun pourcentage n'apparaît, sauf s'il a été explicitement publié (règle de winnerOf).
// Le contrôle d'accès (session admin + phrase secrète du propriétaire) est fait par la route.
import { awardsMembers } from "./members";
import { awardsStore, type AwardsStore } from "./store";
import { AwardsError, PRIVATE_CAT, toPublicMember, winnerOf } from "./server";
import { renderPoster, posterModel, POSTER_FORMATS, type PosterFormat } from "./poster";
import { posterFilename, type Composition, type StyleChoice } from "./studio/model";
import type { PublicAwards, PublicCategory, PublicNominee } from "./public";
import type { Category, Edition, Nominee } from "./types";
import { hasJapanese } from "../member-extras";

if (typeof window !== "undefined") throw new Error("Réservé au serveur.");

export type OwnerPosterState = "pret" | "a-valider" | "honorifique";
export interface OwnerPosterItem {
  categoryId: number; position: number; title: string; state: OwnerPosterState;
  /** Lauréat validé, en clair (affiché au seul propriétaire). */
  winner: string | null; subtitle: string | null; published: boolean;
}

export const isPosterFormat = (v: unknown): v is PosterFormat => typeof v === "string" && v in POSTER_FORMATS;
export const MAX_SUB = 90;
/** Ligne personnalisée : texte court, sans écriture japonaise ni caractère de contrôle. */
export function cleanSub(v: unknown): string | undefined {
  if (typeof v !== "string") return undefined;
  const s = v.replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_SUB);
  if (hasJapanese(s)) throw new AwardsError("Rōmaji uniquement dans la ligne personnalisée.");
  return s;
}

async function load(editionId: number, store: AwardsStore) {
  const e = (await store.editions()).find((x) => x.id === editionId);
  if (!e) throw new AwardsError("Édition inconnue.", 404);
  const cats = (await store.categories(e.id)).filter((c) => !PRIVATE_CAT.has(c.status)).sort((a, b) => a.position - b.position);
  const nominees = (await store.nominees(cats.map((c) => c.id))).filter((n) => !n.withdrawn);
  const results = await store.results(cats.map((c) => c.id));
  return { e, cats, nominees, results };
}

const nameOf = (w: ReturnType<typeof winnerOf>, ns: Nominee[]) =>
  [...ns.filter((n) => w.nomineeIds.includes(n.id)).map((n) => n.title), ...(w.label ? [w.label] : [])].join(" et ") || null;

/** Inventaire des affiches possibles : une par catégorie validée. */
export async function ownerPosterList(editionId: number, store: AwardsStore = awardsStore()) {
  const { e, cats, nominees, results } = await load(editionId, store);
  const items: OwnerPosterItem[] = cats.map((c) => {
    const ns = nominees.filter((n) => n.categoryId === c.id);
    const r = results.find((x) => x.categoryId === c.id);
    if (!r) return { categoryId: c.id, position: c.position, title: c.title, state: c.config.honorary ? "honorifique" : "a-valider", winner: null, subtitle: null, published: false };
    const w = winnerOf(r, c, ns);
    return { categoryId: c.id, position: c.position, title: c.title, state: "pret", winner: nameOf(w, ns), subtitle: w.title, published: !!r.publishedAt };
  });
  return { edition: { id: e.id, year: e.year, title: e.title, status: e.status }, items };
}

function publicCategory(c: Category, ns: Nominee[], w: ReturnType<typeof winnerOf>): PublicCategory {
  const { min, max, points, allowAbstain, required, allowSelfVote, allowChange, tieBreak, choices, maxLength } = c.config;
  return {
    id: c.id, position: c.position, slug: c.slug, title: c.title, description: c.description, question: c.question, emblem: c.emblem,
    mediaUrl: c.mediaUrl, kind: c.kind, rules: { min, max, points, allowAbstain, required, allowSelfVote, allowChange, tieBreak, choices, maxLength },
    status: c.status, opensAt: c.opensAt, closesAt: c.closesAt, open: false,
    nominees: ns.map((n): PublicNominee => ({ id: n.id, kind: n.kind, memberIds: n.memberIds, title: n.title, subtitle: n.subtitle, description: n.description, imageUrl: n.imageUrl, linkUrl: n.linkUrl })),
    winner: w,
  };
}

function editionOf(e: Edition): NonNullable<PublicAwards["edition"]> {
  return {
    slug: e.slug, year: e.year, title: e.title, tagline: e.tagline, intro: "", rules: "", ceremonyAt: null, nominationsAt: null,
    voteOpensAt: null, voteClosesAt: null, posterUrl: null, accent: e.accent, romaji: e.romaji, phase: "closed",
  };
}

export interface OwnerPosterOptions { format: PosterFormat; face: "anime" | "real" | "both"; origin: string; sub?: string; composition?: Composition; style?: StyleChoice }

/** Affiche PNG du lauréat validé d'une catégorie. Erreur 409 tant que la catégorie n'est pas validée. */
export async function renderOwnerPoster(editionId: number, categoryId: number, o: OwnerPosterOptions, store: AwardsStore = awardsStore()) {
  const { e, cats, nominees, results } = await load(editionId, store);
  const c = cats.find((x) => x.id === categoryId);
  if (!c) throw new AwardsError("Catégorie inconnue.", 404);
  const r = results.find((x) => x.categoryId === c.id);
  if (!r) throw new AwardsError("Catégorie pas encore validée : aucune affiche de lauréat.", 409);
  const ns = nominees.filter((n) => n.categoryId === c.id);
  const w = winnerOf(r, c, ns);
  const members = (await awardsMembers()).map(toPublicMember);
  const data: PublicAwards = { available: true, demo: store.demo, edition: editionOf(e), categories: [], members, archives: [] };
  const input = { data, category: publicCategory(c, ns, w), nomineeId: null, winner: true, face: o.face, format: o.format, origin: o.origin, sub: o.sub, pct: true, composition: o.composition, style: o.style };
  const model = posterModel(input);
  if (!model) throw new AwardsError("Aucun lauréat à afficher pour cette catégorie.", 409);
  const png = await renderPoster(input);
  // Nom sans extension : statut, édition, catégorie, composition réellement dessinée, direction, format.
  const name = posterFilename(model, c.position, o.format, "png").replace(/\.png$/, "");
  return { png, slug: name, composition: model.composition, edition: e };
}
