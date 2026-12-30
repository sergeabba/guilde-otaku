import { completeAnimeCombat } from "../../../lib/anime-combat";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import MemberProfileClient, { type ProfileNeighbor } from "./MemberProfileClient";
import { getPublicMember, getPublicMembers, parseMemberId } from "../../../lib/members-server";
import { publicBondViews, bondViewsOf } from "../../../lib/bonds/server";
import { memberLinks } from "../../../lib/liens";
import { memberCardUrl, memberOgUrl, memberProfilePath } from "../../../lib/share";
import { DOSSIER_BASH_DATA, normalizeDossierBashKey } from "../../../lib/dossier-bash";
import { workKey, type FavoriteWork } from "../../../lib/member-extras";
import { rankRomaji, type Rank } from "../../config/ranks";
import { POUVOIRS } from "../../../data/pouvoirs";
import { tinyImage } from "../../../lib/tiny-image";
import { portraitAutoPalette } from "../../../lib/portrait-palette-server";

// Rendue à la demande (la mise en page lit un cookie). Les données des membres sont
// mises en cache côté serveur et vidées à chaque modification dans l'admin
// (lib/revalidate-members.ts) ; les fiches voisines sont préchargées par le navigateur.

interface Props {
  params: Promise<{ id: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

async function load(params: Props["params"]) {
  const id = parseMemberId((await params).id);
  return id === null ? null : getPublicMember(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const found = await load(params);
  // Membre masqué ou inconnu : vraie erreur 404 (les métadonnées sont calculées avant
  // l'envoi de la page aux robots : moteurs de recherche, aperçus WhatsApp…).
  if (!found) notFound();

  const m = found.member;
  const romaji = rankRomaji[m.rank as Rank];
  const title = `${m.name}, ${m.rank} | Guilde Otaku`;
  const description = m.bio
    ? m.bio.slice(0, 155) + (m.bio.length > 155 ? "…" : "")
    : `La fiche de ${m.name}, ${m.rank}${romaji ? ` (${romaji})` : ""} de la Guilde Otaku.`;
  const image = memberOgUrl(m);

  return {
    title,
    description,
    alternates: { canonical: memberProfilePath(m.id) },
    openGraph: {
      title,
      description,
      url: memberProfilePath(m.id),
      siteName: "Guilde Otaku",
      images: [{ url: image, width: 1200, height: 630, type: "image/jpeg", alt: `${m.name} : portrait réel et version anime, ${m.rank}` }],
      locale: "fr_FR",
      type: "profile",
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}

const neighbor = (m: { id: number; name: string; rank: string; animeChar: string; photo: string } | null): ProfileNeighbor | null =>
  m ? { id: m.id, name: m.name, rank: m.rank, image: m.animeChar || m.photo } : null;

/** Relie un favori à la Chronique du Bash quand elle en parle (par titre). */
function chroniqueLinks(works: FavoriteWork[]): Record<string, string> {
  const index = new Map<string, string>();
  for (const c of DOSSIER_BASH_DATA) {
    const slug = normalizeDossierBashKey(c.title).replace(/\s+/g, "-");
    index.set(normalizeDossierBashKey(c.title), slug);
    index.set(normalizeDossierBashKey(c.searchQuery), slug);
  }
  const out: Record<string, string> = {};
  for (const w of works) {
    for (const t of [w.titleRomaji, w.titleLocalized]) {
      const slug = t && index.get(normalizeDossierBashKey(t));
      if (slug) { out[workKey(w)] = slug; break; }
    }
  }
  return out;
}

export default async function MemberPage({ params, searchParams }: Props) {
  const found = await load(params);
  const vue = (await searchParams)?.vue;
  const mode = vue === "planche" || vue === "personnage" || vue === "carte" ? vue : "fiche";
  if (!found) notFound();

  const { member, prev, next } = found;
  const all = getPublicMembers();
  const [backdrop, links, palette, cards] = await Promise.all([
    tinyImage(member.animeChar || member.photo),
    all.then((list) => memberLinks(member.id, list)).catch(() => null),
    member.extras?.theme?.locked ? Promise.resolve(null) : portraitAutoPalette(member.animeChar).catch(() => null),
    all.then((list) => publicBondViews(list)).then((v) => bondViewsOf(member.id, v)).catch(() => []),
  ]);
  const works = [...(member.extras?.favoriteAnime ?? []), ...(member.extras?.favoriteManga ?? [])];

  return (
    <MemberProfileClient
      member={completeAnimeCombat(member)}
      prev={neighbor(prev)}
      next={neighbor(next)}
      cardUrl={memberCardUrl(member)}
      chroniques={chroniqueLinks(works)}
      pouvoirs={POUVOIRS[member.id] ?? null}
      initialMode={mode}
      backdrop={backdrop}
      links={links}
      cards={cards}
      palette={palette}
    />
  );
}
