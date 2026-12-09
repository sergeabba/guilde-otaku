import { hallOfFame } from "../lib/awards/hall";
import { lineageKey, lineageOf, titleHolder } from "../lib/awards/lineage";
import { correctAwards, correctField } from "../lib/historical-corrections";

// Distinctions telles qu'elles figurent sur les fiches (intitulés d'origine).
const members = [
  { id: 5, name: "Roys", awards: [{ title: correctField(5, "badge", "BALLON D'OR 2026")! }] },
  { id: 8, name: "Mike", awards: [{ title: "SURCOTÉ 2025" }] },
  { id: 27, name: "Godwin", awards: [{ title: "SOUS-COTÉ 2025" }] },
  { id: 52, name: "Marie Esther", awards: [{ title: "SOUS-COTÉE 2025" }] },
  { id: 40, name: "Traicy", awards: [{ title: "RECRUE DE L'ANNÉE 2025" }] },
  { id: 24, name: "Saske", awards: [{ title: "FEMME DE L'ANNÉE 2025", year: 2025 }, { title: "RECRUE DE L'ANNÉE 2024", year: 2024 }] },
  { id: 28, name: "Séréna", awards: [{ title: "ANIMATRICE DE L'ANNÉE 2025" }] },
  { id: 15, name: "OXANCE", awards: [{ title: "Duo de l'année avec BVSH" }] },
];
const hall = hallOfFame(members);

describe("correction historique : Roys", () => {
  test("Ballon d'Or 2026 devient 2025, une seule fois, et rien d'autre ne change", () => {
    expect(correctField(5, "badge", "BALLON D'OR 2026")).toBe("BALLON D'OR 2025");
    expect(correctField(5, "badge", "Ballon d’Or 2026")).toBe("BALLON D'OR 2025");
    expect(correctField(5, "badge", "BALLON D'OR 2025")).toBe("BALLON D'OR 2025");
    expect(correctField(6, "badge", "BALLON D'OR 2026")).toBe("BALLON D'OR 2026");
    expect(correctField(5, "bio", "Ballon d'Or 2006 et 2026, actuel MVP")).toBe("Ballon d'Or 2006 et 2025, actuel MVP");
    expect(correctAwards(5, [{ title: "BALLON D'OR 2026", year: 2026 }])).toEqual([{ title: "BALLON D'OR 2025", year: 2025 }]);
  });
  test("le Hall of Fame range Roys en 2025, jamais en 2026", () => {
    const e = hall.find((h) => h.memberIds.includes(5))!;
    expect(e.year).toBe(2025);
    expect(hall.some((h) => h.year === 2026)).toBe(false);
  });
});

describe("filiation des catégories", () => {
  test("clés de famille", () => {
    expect(lineageKey("Surcoté de l'année")).toBe(lineageKey("SURCOTÉ 2025"));
    expect(lineageKey("Sous-coté de l'année")).toBe(lineageKey("SOUS-COTÉE 2025"));
    expect(lineageKey("Recrue de l'année")).toBe(lineageKey("MEILLEURE RECRUE DE L'ANNÉE 2025"));
    expect(lineageKey("Animatrice de l'année")).toBe(lineageKey("ANIMATRICE DE L'ANNÉE 2025"));
    expect(lineageKey("Duo de l'année")).toBe(lineageKey("Duo de l'année avec BVSH"));
    expect(lineageKey("Ballon d'Or")).not.toBe(lineageKey("Jaïze d'Or"));
  });
  test("tenant du titre du Ballon d'Or : Roys, 2025", () => {
    const h = titleHolder("Ballon d'Or", hall, 2026)!;
    expect(h.memberIds).toEqual([5]);
    expect(h.year).toBe(2025);
  });
  test("précédents lauréats, du plus récent au plus ancien", () => {
    expect(lineageOf("Recrue de l'année", hall).map((h) => h.year)).toEqual([2025, 2024]);
    expect(lineageOf("Sous-coté de l'année", hall).flatMap((h) => h.memberIds).sort()).toEqual([27, 52]);
    expect(lineageOf("Catégorie sans histoire", hall)).toEqual([]);
  });
});
