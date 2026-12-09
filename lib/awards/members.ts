// Vue des membres utile aux Awards (identité, portraits recadrés, palmarès), tirée des
// mêmes données publiques que l'annuaire. Rien n'est ajouté ni déduit.
import type { Rank } from "../../data/members";
import type { Member } from "../../data/members";
import { getPublicMembers } from "../members-server";
import { memberAwards, objectPosition, type MemberAward } from "../member-extras";
import { rankAccents, rankRomaji } from "../../app/config/ranks";
import { portraitSeries, seriesLogoSrc } from "../series-logo";

export interface AwardsMember {
  id: number; name: string; first: string; rank: Rank; romaji: string; accent: string;
  anime: string | null; real: string | null; animePos: string; realPos: string;
  /** Zoom du recadrage (1 = aucun ; main ne gère pas encore de zoom). */
  animeZoom: number; realZoom: number;
  alias: string | null;
  awards: MemberAward[];
  series: { title: string; logo: string | null } | null;
}

/** Prénom d'affichage : premier mot, ou deux s'il est très court (« Dr Leyna-Chloé »). */
export function shortName(name: string): string {
  const w = name.replace(/["“”«»()]/g, " ").trim().split(/\s+/);
  return w[0].length <= 3 && w[1] ? `${w[0]} ${w[1]}` : w[0];
}

export function toAwardsMember(m: Member): AwardsMember {
  const x = m.extras ?? {};
  const s = portraitSeries(m);
  return {
    id: m.id, name: m.name, first: shortName(m.name), rank: m.rank,
    romaji: rankRomaji[m.rank] ?? "", accent: x.card?.color ?? rankAccents[m.rank] ?? "#c9a84c",
    anime: m.animeChar || null, real: m.photo || null,
    animePos: objectPosition(x.animeFocus, "50% 18%"), realPos: objectPosition(x.photoFocus, "50% 22%"),
    animeZoom: 1, realZoom: 1,
    alias: x.displayNameRomaji ?? null,
    awards: memberAwards(m),
    series: s ? { title: s.title, logo: seriesLogoSrc(m) } : null,
  };
}

export async function awardsMembers(): Promise<AwardsMember[]> {
  return (await getPublicMembers()).map(toAwardsMember);
}
