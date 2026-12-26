
import { nomineesVisible } from "../lib/awards/server";
import { categoryOpen, parseConfig } from "../lib/awards/engine";
import type { Edition, Category } from "../lib/awards/types";

describe("Intégration Awards 2026 : nominations sans ouverture", () => {
  it("conserve les nominations visibles avant le scrutin", () => {
    expect(nomineesVisible(
      { year: 2026, status: "announced" },
      { status: "announced" }
    )).toBe(true);
  });

  it("interdit le vote lorsque l'édition est annoncée", () => {
    const edition = {
      year: 2026, status: "announced",
      voteOpensAt: null, voteClosesAt: null
    } as Edition;
    const category = {
      status: "open", kind: "single", config: parseConfig("single", {}),
      opensAt: null, closesAt: null
    } as Category;
    expect(categoryOpen(edition, category)).toBe(false);
  });

  it("ne rend pas visibles les nominations masquées", () => {
    expect(nomineesVisible(
      { year: 2026, status: "announced" },
      { status: "hidden" }
    )).toBe(false);
  });
});
