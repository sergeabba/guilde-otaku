import { editionShowcase, showcaseYear, archiveYears } from "../lib/awards/showcase";
import { AWARDS_ARCHIVE } from "../data/awards-archive";

describe("vitrine des archives Awards", () => {
  it("met en vitrine l'édition précédant l'édition en cours", () => {
    expect(archiveYears()[0]).toBe(2025);
    expect(showcaseYear(2026)).toBe(2025);
    expect(showcaseYear(2025)).toBe(2024);
    expect(showcaseYear(null)).toBe(2025);
    expect(showcaseYear(2020)).toBeNull();
  });

  it("2025 : Roys seul triple lauréat individuel, duo Bash et Oxance, Jaïze d'Or à part", () => {
    const s = editionShowcase(2025)!;
    expect(s.total).toBe(AWARDS_ARCHIVE.filter((e) => e.year === 2025).length);
    expect(s.multiples.map((m) => m.laureate.name)).toEqual(["Roys"]);
    expect(s.multiples[0].categories).toEqual(["Ballon d'Or", "MVP", "Homme de l'année"]);
    expect(s.duo?.laureates?.map((l) => l.name)).toEqual(["Bash", "Oxance"]);
    expect(s.hommage.map((e) => e.category)).toEqual(["Jaïze d'Or"]);
    // Toutes les distinctions sont rangées une seule fois.
    const shown = s.groups.flatMap((g) => g.items).length + s.hommage.length;
    expect(shown).toBe(s.total);
    expect(s.groups.map((g) => g.group)).toEqual(["majeure", "communaute", "chaos", "relations", "culture"]);
  });

  it("année absente des archives : pas de vitrine", () => {
    expect(editionShowcase(1999)).toBeNull();
  });
});
