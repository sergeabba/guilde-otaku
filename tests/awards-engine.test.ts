import { categoryIssues, categoryOpen, editionVoting, parseConfig, publicPhase, validateAnswer } from "../lib/awards/engine";
import { tally, tallyCsv } from "../lib/awards/tally";
import type { Answer, BallotKind, Category, Nominee } from "../lib/awards/types";

const nom = (id: number, memberIds: number[] = [id], extra: Partial<Nominee> = {}): Nominee => ({
  id, categoryId: 1, position: id, kind: memberIds.length > 1 ? "duo" : "member", memberIds, title: `N${id}`, subtitle: "", description: "", imageUrl: null, linkUrl: null, withdrawn: false, ...extra,
});
const cat = (kind: BallotKind, cfg: Record<string, unknown> = {}): Pick<Category, "id" | "kind" | "config" | "title" | "question"> => ({ id: 1, kind, config: parseConfig(kind, cfg), title: "T", question: "Q ?" });
const ctx = { voterMemberId: 7 };
const NOMS = [nom(1), nom(2), nom(3), nom(4)];

describe("configuration", () => {
  it("donne des valeurs par défaut cohérentes", () => {
    const c = parseConfig("ranked", {});
    expect(c).toMatchObject({ min: 3, max: 3, points: [3, 2, 1], allowAbstain: true, allowSelfVote: false, tieBreak: "ex_aequo" });
  });
  it("refuse un barème croissant ou incomplet et garde le barème par défaut", () => {
    expect(parseConfig("ranked", { max: 3, points: [1, 2, 3] }).points).toEqual([3, 2, 1]);
    expect(parseConfig("ranked", { max: 3, points: [5, 3] }).points).toEqual([3, 2, 1]);
    expect(parseConfig("ranked", { max: 3, points: [5, 3, 1] }).points).toEqual([5, 3, 1]);
  });
  it("ramène min sous max et n'accepte « premières places » que pour un classement", () => {
    expect(parseConfig("multi", { min: 5, max: 2 })).toMatchObject({ min: 2, max: 2 });
    expect(parseConfig("single", { tieBreak: "first_places" }).tieBreak).toBe("ex_aequo");
  });
  it("signale une catégorie impossible à ouvrir", () => {
    expect(categoryIssues(cat("single"), [nom(1)])).toContain("Il faut au moins deux nommés.");
    expect(categoryIssues(cat("choices"), [])).toContain("Il faut au moins deux options.");
  });
});

describe("phases", () => {
  const now = Date.parse("2026-12-10T12:00:00Z");
  const e = { status: "voting" as const, voteOpensAt: "2026-12-01T00:00:00Z", voteClosesAt: "2026-12-20T00:00:00Z" };
  it("ouvre le vote seulement dans la fenêtre", () => {
    expect(editionVoting(e, now)).toBe(true);
    expect(editionVoting(e, Date.parse("2026-12-20T00:00:00Z"))).toBe(false);
    expect(editionVoting({ ...e, status: "paused" }, now)).toBe(false);
    expect(publicPhase(e, Date.parse("2026-12-21T00:00:00Z"))).toBe("closed");
  });
  it("ferme une catégorie à sa propre date", () => {
    expect(categoryOpen(e, { status: "open", opensAt: null, closesAt: "2026-12-05T00:00:00Z" }, now)).toBe(false);
    expect(categoryOpen(e, { status: "open", opensAt: null, closesAt: null }, now)).toBe(true);
    expect(categoryOpen(e, { status: "closed", opensAt: null, closesAt: null }, now)).toBe(false);
  });
});

describe("validation des réponses", () => {
  it("choix unique : accepte un nommé, refuse l'inconnu, le retiré et la forme étrangère", () => {
    expect(validateAnswer(cat("single"), NOMS, { nominee: 2 }, ctx)).toEqual({ ok: { nominee: 2 } });
    expect(validateAnswer(cat("single"), NOMS, { nominee: 99 }, ctx)).toHaveProperty("error");
    expect(validateAnswer(cat("single"), [nom(1), nom(2, [2], { withdrawn: true })], { nominee: 2 }, ctx)).toHaveProperty("error");
    expect(validateAnswer(cat("single"), NOMS, { nominee: 2, extra: 1 }, ctx)).toHaveProperty("error");
    expect(validateAnswer(cat("single"), NOMS, { nominee: "2" }, ctx)).toHaveProperty("error");
  });
  it("vote pour soi-même interdit par défaut, permis si la catégorie l'autorise", () => {
    const self = [nom(7), nom(8)];
    expect(validateAnswer(cat("single"), self, { nominee: 7 }, ctx)).toEqual({ error: "Le vote pour soi-même n'est pas autorisé dans cette catégorie." });
    expect(validateAnswer(cat("single", { allowSelfVote: true }), self, { nominee: 7 }, ctx)).toEqual({ ok: { nominee: 7 } });
    // Un duo dont le votant fait partie compte aussi comme un vote pour soi-même.
    expect(validateAnswer(cat("single"), [nom(20, [7, 8]), nom(21, [1, 2])], { nominee: 20 }, ctx)).toHaveProperty("error");
  });
  it("choix multiples : bornes et doublons", () => {
    const c = cat("multi", { min: 2, max: 3 });
    expect(validateAnswer(c, NOMS, { nominees: [1] }, ctx)).toHaveProperty("error");
    expect(validateAnswer(c, NOMS, { nominees: [1, 1] }, ctx)).toHaveProperty("error");
    expect(validateAnswer(c, NOMS, { nominees: [1, 2, 3, 4] }, ctx)).toHaveProperty("error");
    expect(validateAnswer(c, NOMS, { nominees: [1, 3] }, ctx)).toEqual({ ok: { nominees: [1, 3] } });
  });
  it("abstention et caractère obligatoire", () => {
    expect(validateAnswer(cat("single"), NOMS, { abstain: true }, ctx)).toEqual({ ok: { abstain: true } });
    expect(validateAnswer(cat("single", { allowAbstain: false }), NOMS, { abstain: true }, ctx)).toHaveProperty("error");
    expect(validateAnswer(cat("single", { required: true }), NOMS, null, ctx)).toHaveProperty("error");
    expect(validateAnswer(cat("single"), NOMS, null, ctx)).toEqual({ ok: null });
  });
  it("duo composé : membres individuels seulement, ordre normalisé", () => {
    const c = cat("pair");
    expect(validateAnswer(c, NOMS, { members: [3, 1] }, ctx)).toEqual({ ok: { members: [1, 3] } });
    expect(validateAnswer(c, [...NOMS, nom(30, [1, 2])], { members: [30, 1] }, ctx)).toHaveProperty("error");
    expect(validateAnswer(c, NOMS, { members: [1] }, ctx)).toHaveProperty("error");
  });
  it("oui/non, choix personnalisés, réponse libre", () => {
    expect(validateAnswer(cat("yesno"), [], { value: "yes" }, ctx)).toEqual({ ok: { value: "yes" } });
    expect(validateAnswer(cat("yesno"), [], { value: "peut-être" }, ctx)).toHaveProperty("error");
    const ch = cat("choices", { choices: [{ id: "a", label: "A" }, { id: "b", label: "B" }] });
    expect(validateAnswer(ch, [], { choices: ["a"] }, ctx)).toEqual({ ok: { choices: ["a"] } });
    expect(validateAnswer(ch, [], { choices: ["z"] }, ctx)).toHaveProperty("error");
    const fr = cat("free", { maxLength: 20 });
    expect(validateAnswer(fr, [], { text: "  Une <b>idée</b> " }, ctx)).toEqual({ ok: { text: "Une b idée /b" } });
    expect(validateAnswer(fr, [], { text: "x".repeat(21) }, ctx)).toHaveProperty("error");
  });
});

describe("dépouillement", () => {
  it("choix unique : voix, pourcentages hors abstention, égalité ex aequo", () => {
    const a: Answer[] = [{ nominee: 1 }, { nominee: 2 }, { nominee: 1 }, { nominee: 2 }, { abstain: true }];
    const t = tally(cat("single"), NOMS, a);
    expect(t).toMatchObject({ answered: 5, abstentions: 1, expressed: 4, tie: true, needsOwner: false });
    expect(t.leaders.sort()).toEqual(["n:1", "n:2"]);
    expect(t.rows.find((r) => r.key === "n:1")).toMatchObject({ votes: 2, pct: 50, rank: 1 });
    expect(t.rows.find((r) => r.key === "n:3")).toMatchObject({ votes: 0, rank: 3 });
  });
  it("égalité confiée au propriétaire", () => {
    const t = tally(cat("single", { tieBreak: "owner" }), NOMS, [{ nominee: 1 }, { nominee: 2 }]);
    expect(t.needsOwner).toBe(true);
  });
  it("classement : barème, départage par premières places", () => {
    const c = cat("ranked", { min: 2, max: 2, points: [2, 1], tieBreak: "first_places" });
    // n1 : 2+1 = 3 pts (1 première) ; n2 : 1+2 = 3 pts (1 première) ; n3 : 2 pts.
    // Égalité parfaite n1/n2 -> ex aequo malgré le départage.
    const a: Answer[] = [{ ranking: [1, 2] }, { ranking: [2, 1] }, { ranking: [3, 4] }];
    let t = tally(c, NOMS, a);
    expect(t.tie).toBe(true);
    // Une première place de plus pour n2 à points égaux : n2 passe devant.
    t = tally(c, NOMS, [{ ranking: [1, 3] }, { ranking: [2, 1] }, { ranking: [2, 1] }, { ranking: [3, 1] }, { ranking: [4, 2] }]);
    const n1 = t.rows.find((r) => r.key === "n:1")!, n2 = t.rows.find((r) => r.key === "n:2")!;
    expect(n1.points).toBe(5); expect(n2.points).toBe(5);
    expect(n2.places[0]).toBe(2); expect(n1.places[0]).toBe(1);
    // Points égaux, n2 a plus de premières places -> n2 devant.
    expect(n2.rank).toBe(1); expect(n1.rank).toBe(2); expect(t.tie).toBe(false);
    const total = t.rows.reduce((s, r) => s + r.points, 0);
    expect(n2.pct).toBeCloseTo((5 / total) * 100, 1);
  });
  it("nommé retiré : sort du classement, les suivants remontent ; bulletin vide annulé", () => {
    const noms = [nom(1), nom(2, [2], { withdrawn: true }), nom(3)];
    const c = cat("ranked", { min: 2, max: 2, points: [2, 1] });
    const t = tally(c, noms, [{ ranking: [2, 3] }, { ranking: [2] }]);
    expect(t.rows.find((r) => r.key === "n:3")).toMatchObject({ points: 2 });
    expect(t.voided).toBe(1);
    expect(t.rows.some((r) => r.key === "n:2")).toBe(false);
  });
  it("choix multiples : pourcentage par bulletin, total au-delà de 100 %", () => {
    const t = tally(cat("multi", { min: 1, max: 2 }), NOMS, [{ nominees: [1, 2] }, { nominees: [1] }]);
    expect(t.rows.find((r) => r.key === "n:1")!.pct).toBe(100);
    expect(t.rows.find((r) => r.key === "n:2")!.pct).toBe(50);
  });
  it("duo composé : compositions regroupées quel que soit l'ordre", () => {
    const t = tally(cat("pair"), NOMS, [{ members: [1, 2] }, { members: [1, 2] }, { members: [3, 4] }]);
    expect(t.rows[0]).toMatchObject({ key: "p:1-2", votes: 2, memberIds: [1, 2] });
  });
  it("réponses libres regroupées sans pourcentage", () => {
    const t = tally(cat("free"), [], [{ text: "Frieren" }, { text: "frieren " }, { text: "Dandadan" }]);
    expect(t.free).toEqual([{ text: "Frieren", count: 2 }, { text: "Dandadan", count: 1 }]);
    expect(t.rows).toEqual([]);
  });
  it("export CSV : agrégé, neutralise les formules", () => {
    const t = tally(cat("single"), [nom(1, [1], { title: "=HYPERLINK(1)" }), nom(2)], [{ nominee: 1 }]);
    const csv = tallyCsv([{ category: "Cat", t }]);
    expect(csv).toContain(`"'=HYPERLINK(1)"`);
    expect(csv).not.toContain("ballot");
  });
});

describe("joinNames", () => {
  const { joinNames } = jest.requireActual("../lib/awards/engine") as typeof import("../lib/awards/engine");
  it("joint des noms simples à la française", () => {
    expect(joinNames(["A"])).toBe("A");
    expect(joinNames(["A ", " B"])).toBe("A et B");
    expect(joinNames(["A", "B", "C"])).toBe("A, B et C");
  });
  it("sépare les duos ex aequo sans les mélanger", () => {
    expect(joinNames(["Roys et Don Sergio", "Anthony et Mike"])).toBe("Roys et Don Sergio · Anthony et Mike");
  });
});
