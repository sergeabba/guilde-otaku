import { categoryIssues, parseConfig } from "../lib/awards/engine";
import { familyOfCategory, groupByFamily } from "../lib/awards/families";

describe("catégories 2026 : familles et hommage", () => {
  it("lit la famille, l'hommage, le type de candidature et la taille des collectifs", () => {
    const c = parseConfig("single", { family: "chaos", candidate: "groupe", groupMin: 3, groupMax: 6, coLaureates: true });
    expect(c).toMatchObject({ family: "chaos", honorary: false, candidate: "groupe", groupMin: 3, groupMax: 6, coLaureates: true });
    const bad = parseConfig("single", { family: "inventee", candidate: "x", groupMin: 9, groupMax: 3 });
    expect(bad).toMatchObject({ family: "", candidate: "libre", groupMin: 3, groupMax: 3 });
  });
  it("une distinction honorifique ne peut jamais s'ouvrir au vote", () => {
    const config = parseConfig("single", { honorary: true });
    const issues = categoryIssues({ kind: "single", config, question: "Q ?", title: "Jaïze d'Or" }, [{ withdrawn: false, memberIds: [1] }, { withdrawn: false, memberIds: [2] }]);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatch(/honorifique/);
  });
  it("range les 26 identifiants officiels dans leurs six familles", () => {
    expect(familyOfCategory("jaize-d-or").id).toBe("hommage");
    expect(familyOfCategory("mot-de-l-annee").id).toBe("culture");
    expect(familyOfCategory("couple-de-l-annee").id).toBe("relations");
    expect(familyOfCategory("x", "chaos").id).toBe("chaos");
    const g = groupByFamily([{ slug: "jaize-d-or" }, { slug: "drama-de-l-annee" }, { slug: "mvp" }, { slug: "anime-de-l-annee" }]);
    expect(g.map((x) => x.family.id)).toEqual(["majeure", "chaos", "culture", "hommage"]);
  });
});
