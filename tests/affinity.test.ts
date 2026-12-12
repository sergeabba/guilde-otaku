import { computeAffinities, familyOf, normTitle, sanitizeConfig, universeGroups, DEFAULT_CONFIG, type AffinityInput } from "../lib/affinity";
import type { FavoriteWork } from "../lib/member-extras";

const work = (title: string, id: number, kind: "ANIME" | "MANGA" = "ANIME"): { title: string; raw: FavoriteWork } =>
  ({ title, raw: { source: "anilist", sourceId: id, kind, titleRomaji: title } as FavoriteWork });
const m = (id: number, p: Partial<AffinityInput> = {}): AffinityInput => ({ id, origin: null, works: [], tracks: [], teams: [], awards: [], ...p });

describe("familles de franchises", () => {
  it("normalise les titres", () => {
    expect(normTitle("JoJo's Bizarre Adventure")).toBe("jojos bizarre adventure");
    expect(normTitle("L'Attaque des Titans")).toBe("lattaque des titans");
  });
  it("rattache les séries d'une même saga sans les confondre", () => {
    expect(familyOf("Naruto Shippuden", DEFAULT_CONFIG)?.id).toBe("naruto");
    expect(familyOf("Boruto: Naruto Next Generations", DEFAULT_CONFIG)?.id).toBe("naruto");
    expect(familyOf("Dragon Ball Daima", DEFAULT_CONFIG)?.id).toBe("dragon-ball");
    expect(familyOf("Fate/Zero", DEFAULT_CONFIG)?.id).toBe("fate");
  });
  it("ne fusionne pas des titres qui se ressemblent seulement", () => {
    expect(familyOf("Narutaru", DEFAULT_CONFIG)).toBeNull();
    expect(familyOf("Monster Hunter", DEFAULT_CONFIG)).toBeNull();
    expect(familyOf("Fate of the Clockmaker", DEFAULT_CONFIG)).toBeNull();
  });
  it("applique les corrections de l'admin", () => {
    const cfg = sanitizeConfig({ titleMap: { "Boruto": "aucune", "Road to Ninja": "naruto" } });
    expect(familyOf("Boruto", cfg)).toBeNull();
    expect(familyOf("Road to Ninja", cfg)?.id).toBe("naruto");
  });
});

describe("affinités", () => {
  const naruto = { title: "Naruto Shippuden", ref: "tv:31910" };
  it("rapproche deux personnages du même univers, quel que soit le grade", () => {
    const [p] = computeAffinities([m(1, { origin: naruto }), m(2, { origin: naruto })]);
    expect(p.reasons.map((r) => r.kind)).toEqual(["univers"]);
    expect(p.reasons[0].text).toContain("Naruto Shippuden");
  });
  it("reconnaît la même saga entre deux séries différentes", () => {
    const [p] = computeAffinities([m(1, { origin: naruto }), m(2, { origin: { title: "Boruto", ref: "tv:70881" } })]);
    expect(p.reasons[0].kind).toBe("saga");
  });
  it("rassemble toutes les raisons d'une paire sur une seule carte", () => {
    const shared = work("Tokyo Revengers", 120120, "MANGA");
    const res = computeAffinities([
      m(1, { origin: naruto, works: [shared], teams: [{ id: 9, name: "Les Kage" }] }),
      m(2, { origin: naruto, works: [shared], teams: [{ id: 9, name: "Les Kage" }] }),
    ]);
    expect(res).toHaveLength(1);
    expect(res[0].reasons.map((r) => r.kind)).toEqual(["univers", "favori", "equipe"]);
  });
  it("ignore les doublons, le membre lui-même et les paires masquées", () => {
    const a = m(1, { origin: naruto }), b = m(2, { origin: naruto });
    expect(computeAffinities([a, a, b])).toHaveLength(1);
    expect(computeAffinities([a, b], sanitizeConfig({ hidden: ["1-2"] }))).toHaveLength(0);
    expect(computeAffinities([a, b], sanitizeConfig({ hidden: ["1-2:univers"] }))).toHaveLength(0);
  });
  it("n'invente rien sans donnée commune", () => {
    expect(computeAffinities([m(1, { origin: naruto }), m(2)])).toEqual([]);
  });
  it("regroupe les membres par univers d'origine", () => {
    const g = universeGroups([m(1, { origin: naruto }), m(2, { origin: { title: "Boruto", ref: "tv:70881" } }), m(3, { origin: { title: "Bleach", ref: "tv:30984" } })]);
    expect(g).toEqual([{ id: "f:naruto", label: "Naruto", works: ["Naruto Shippuden", "Boruto"], members: [1, 2] }]);
  });
});

import { familyOfCategory, groupByFamily } from "../lib/awards/families";
describe("familles de catégories des Awards", () => {
  it("classe les 15 catégories 2026 et range l'inconnu à part", () => {
    expect(familyOfCategory("ballon-d-or").id).toBe("majeure");
    expect(familyOfCategory("duo-de-l-annee").id).toBe("relations");
    expect(familyOfCategory("inconnue").id).toBe("autres");
    const g = groupByFamily([{ slug: "fantome-de-l-annee" }, { slug: "mvp" }, { slug: "x" }]);
    expect(g.map((x) => x.family.id)).toEqual(["majeure", "chaos", "autres"]);
  });
});
