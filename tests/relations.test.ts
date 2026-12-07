import { culturalAffinities, roleOf, validateRelation } from "../lib/relations-logic";

const ids = new Set([1, 3, 5, 24]);

describe("liens de la Guilde : validation", () => {
  it("refuse un membre inconnu ou une relation avec soi-même", () => {
    expect(validateRelation({ member_a: 1, member_b: 99, kind: "amitie" }, ids)).toHaveProperty("error");
    expect(validateRelation({ member_a: 3, member_b: 3, kind: "amitie" }, ids)).toHaveProperty("error");
  });

  it("exige un libellé pour le type « autre »", () => {
    expect(validateRelation({ member_a: 1, member_b: 3, kind: "autre" }, ids)).toHaveProperty("error");
    const ok = validateRelation({ member_a: 1, member_b: 3, kind: "autre", custom_label: "Compagnons de quiz" }, ids);
    expect("row" in ok && ok.row.custom_label).toBe("Compagnons de quiz");
  });

  it("ne publie jamais sans l'accord des deux membres", () => {
    expect(validateRelation({ member_a: 1, member_b: 3, kind: "duo", status: "published", consent_a: true }, ids)).toHaveProperty("error");
    const ok = validateRelation({ member_a: 1, member_b: 3, kind: "duo", status: "published", consent_a: true, consent_b: true }, ids);
    expect("row" in ok && ok.row.status).toBe("published");
  });

  it("range un lien mutuel dans l'ordre et garde les accords avec leur membre", () => {
    const v = validateRelation({ member_a: 5, member_b: 1, kind: "amitie", consent_a: true, consent_b: false }, ids);
    expect("row" in v && [v.row.member_a, v.row.member_b, v.row.consent_a, v.row.consent_b]).toEqual([1, 5, false, true]);
  });

  it("garde le sens du mentor vers le disciple", () => {
    const v = validateRelation({ member_a: 5, member_b: 1, kind: "mentor" }, ids);
    expect("row" in v && [v.row.member_a, v.row.reciprocity]).toEqual([5, "a_vers_b"]);
    if ("row" in v) { expect(roleOf(v.row, 5)).toBe("Mentor"); expect(roleOf(v.row, 1)).toBe("Disciple"); }
  });

  it("refuse l'écriture japonaise", () => {
    expect(validateRelation({ member_a: 1, member_b: 3, kind: "amitie", name: "友情" }, ids)).toHaveProperty("error");
  });
});

describe("affinités culturelles", () => {
  const w = (title: string) => ({ title, raw: { source: "manual" as const, kind: "ANIME" as const, titleRomaji: title } });
  it("ne rapproche que les membres qui partagent vraiment une œuvre, avec la liste en preuve", () => {
    const out = culturalAffinities([
      { id: 1, works: [w("Gintama"), w("One Piece")] },
      { id: 3, works: [w("One Piece")] },
      { id: 5, works: [w("Naruto")] },
    ]);
    expect(out).toEqual([{ a: 1, b: 3, shared: ["One Piece"] }]);
  });
});

describe("palmarès : membres cités", () => {
  const { parseMemberExtras } = jest.requireActual("../lib/member-extras") as typeof import("../lib/member-extras");
  const { cites } = jest.requireActual("../lib/studio-data") as typeof import("../lib/studio-data");
  it("garde les identifiants valides, sans doublon", () => {
    const x = parseMemberExtras({ awards: [{ title: "Duo de l'année", with: [3, "5", 3, -1, "x"] }] });
    expect(x?.awards?.[0].with).toEqual([3, 5]);
  });
  it("la liste choisie fait foi, sinon le nom dans le texte", () => {
    const roys = { id: 3, name: "Roys", first: "Roys", alias: null };
    expect(cites({ title: "Prix de Roys", with: [5] }, roys)).toBe(false);
    expect(cites({ title: "Duo", with: [3] }, roys)).toBe(true);
    expect(cites({ title: "Prix de Roys" }, roys)).toBe(true);
  });
});
