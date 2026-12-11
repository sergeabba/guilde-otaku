// Podium des Awards : places 2 et 3 derrière le ou les lauréats (rangs olympiques).
import { parsePodium, podiumFromRows, podiumPlaces } from "../lib/awards/podium";

const row = (key: string, rank: number, votes: number) => ({ key, rank, votes });

describe("podium", () => {
  it("donne les 2e et 3e places derrière le lauréat", () => {
    const rows = [row("n:1", 1, 9), row("n:2", 2, 5), row("n:3", 3, 2), row("n:4", 4, 1)];
    expect(podiumFromRows(rows, ["n:1"])).toEqual(["2:n:2", "3:n:3"]);
  });
  it("réunit les ex aequo et saute la place suivante", () => {
    const rows = [row("n:1", 1, 9), row("n:2", 2, 4), row("n:3", 2, 4), row("n:4", 4, 1)];
    expect(podiumFromRows(rows, ["n:1"])).toEqual(["2:n:2", "2:n:3"]);
    expect(podiumPlaces(["2:n:2", "2:n:3"])).toEqual([{ place: 2, keys: ["n:2", "n:3"] }]);
  });
  it("tient compte de lauréats ex aequo", () => {
    const rows = [row("n:1", 1, 5), row("n:2", 1, 5), row("n:3", 3, 2)];
    expect(podiumFromRows(rows, ["n:1", "n:2"])).toEqual(["3:n:3"]);
  });
  it("ignore les lignes sans voix et suit un lauréat choisi hors décompte", () => {
    const rows = [row("n:1", 1, 3), row("n:2", 2, 2), row("n:3", 3, 0)];
    expect(podiumFromRows(rows, ["n:2"])).toEqual(["2:n:1"]);
  });
  it("lit sans erreur des entrées mal formées", () => {
    expect(parsePodium(["x", "4:n:1", "3:n:2", "2:p:1-2"])).toEqual([{ place: 2, key: "p:1-2" }, { place: 3, key: "n:2" }]);
  });
});
