import { parseAmbassadors, AMBASSADOR_SECTIONS, MAX_LINE } from "../lib/home/ambassadors";

describe("ambassadeurs des rubriques", () => {
  it("garde les rubriques connues, un seul ambassadeur par rubrique, dans l'ordre de la navigation", () => {
    const list = parseAmbassadors({ list: [
      { section: "jeux", memberId: 2 }, { section: "awards", memberId: 5, line: "  Triple   lauréat " },
      { section: "awards", memberId: 9 }, { section: "membres", memberId: 1 }, { section: "inconnue", memberId: 3 },
      { section: "teams", memberId: 0 }, { section: "liens", memberId: "x" },
    ] });
    expect(list).toEqual([{ section: "awards", memberId: 5, line: "Triple lauréat" }, { section: "jeux", memberId: 2 }]);
  });
  it("refuse l'écriture japonaise et borne la phrase", () => {
    expect(parseAmbassadors({ list: [{ section: "awards", memberId: 5, line: "賞" }] })).toEqual([]);
    const [a] = parseAmbassadors({ list: [{ section: "awards", memberId: 5, line: "a".repeat(400) }] });
    expect(a.line).toHaveLength(MAX_LINE);
  });
  it("tolère un contenu absent", () => {
    expect(parseAmbassadors(null)).toEqual([]);
    expect(AMBASSADOR_SECTIONS).not.toContain("membres");
  });
});
