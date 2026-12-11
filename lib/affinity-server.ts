// Affinités : réglages enregistrés et données d'entrée tirées des vraies fiches. Module serveur.
// Le calcul se refait à chaque rendu (pages revalidées) : une fiche modifiée met ses affinités à jour.
import { unstable_cache } from "next/cache";
import type { Member } from "../data/members";
import { DEFAULT_CONFIG, sanitizeConfig, type AffinityConfig, type AffinityInput } from "./affinity";
import { portraitSeries } from "./series-logo";
import { workTitle } from "./member-extras";
import { readSetting } from "./site-settings";
import { listTeams } from "./teams";

export const AFFINITY_TAG = "affinities";

export const affinityConfig = unstable_cache(
  async (): Promise<{ available: boolean; config: AffinityConfig; updatedAt: string | null }> => {
    try {
      const s = await readSetting("affinities");
      return { available: s.available, config: s.value ? sanitizeConfig(s.value) : DEFAULT_CONFIG, updatedAt: s.updatedAt };
    } catch { return { available: false, config: DEFAULT_CONFIG, updatedAt: null }; }
  },
  ["affinity-config-v1"], { revalidate: 600, tags: [AFFINITY_TAG] },
);

/** Entrées du calcul : univers du personnage, favoris, musiques, équipes et distinctions collectives. */
export async function affinityInputs(members: Member[]): Promise<AffinityInput[]> {
  const tm = await listTeams(true).catch(() => ({ available: false, teams: [] }));
  const visible = new Set(members.map((m) => m.id));
  return members.map((m) => {
    const x = m.extras ?? {};
    const s = portraitSeries(m);
    return {
      id: m.id,
      origin: s ? { title: s.title, ref: s.tmdb } : null,
      works: [...(x.favoriteAnime ?? []), ...(x.favoriteManga ?? [])].map((w) => ({ title: workTitle(w), raw: w })).filter((w) => w.title),
      tracks: (x.music ?? []).map((t) => ({ key: `${t.provider}:${t.id}`, title: t.title ?? "", artist: t.artist ?? "" })),
      teams: tm.teams.filter((t) => t.slots.some((sl) => sl.memberId === m.id)).map((t) => ({ id: t.id, name: t.name })),
      awards: (x.awards ?? []).filter((a) => (a.with ?? []).some((id) => id !== m.id && visible.has(id)))
        .map((a) => ({ key: `${a.title.trim().toLowerCase()}|${a.year ?? ""}`, title: a.title, year: a.year })),
    };
  });
}
