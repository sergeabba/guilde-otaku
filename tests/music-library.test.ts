import { parseLibrary, upsertLibrary, libraryUsage, toMemberTrack, trackKey, MAX_LIBRARY } from "../lib/music-library";

const yt = { provider: "youtube" as const, id: "dQw4w9WgXcQ", title: "Again" };
const sp = { provider: "spotify" as const, id: "track/4uLU6hMCjMI75M1A2tKUQC", title: "Unravel" };

describe("bibliothèque musicale", () => {
  it("valide, dédoublonne et filtre les étiquettes", () => {
    const lib = parseLibrary({ tracks: [{ ...yt, tags: ["ost", "inconnue", "ost"] }, { ...yt, title: "Doublon" }, { provider: "x", id: "1" }, sp] });
    expect(lib.map((t) => t.key)).toEqual([trackKey(yt), trackKey(sp)]);
    expect(lib[0].tags).toEqual(["ost"]);
    expect(lib[0].title).toBe("Again");
  });
  it("tolère un contenu absent ou malformé", () => {
    expect(parseLibrary(null)).toEqual([]);
    expect(parseLibrary({ tracks: "non" })).toEqual([]);
  });
  it("borne la taille", () => {
    const many = Array.from({ length: MAX_LIBRARY + 20 }, (_, i) => ({ provider: "youtube", id: `abcdefghi${String(i).padStart(2, "0")}`.slice(-11), title: `T${i}` }));
    expect(parseLibrary({ tracks: many }).length).toBeLessThanOrEqual(MAX_LIBRARY);
  });
  it("ajoute en tête puis met à jour sans doublon en fusionnant les étiquettes", () => {
    let lib = upsertLibrary([], yt, ["theme"], "2026-12-01T00:00:00.000Z");
    lib = upsertLibrary(lib, { ...yt, title: "Again (TV)" }, ["ost"]);
    expect(lib).toHaveLength(1);
    expect(lib[0]).toMatchObject({ title: "Again (TV)", tags: ["theme", "ost"], addedAt: "2026-12-01T00:00:00.000Z" });
    lib = upsertLibrary(lib, sp);
    expect(lib[0].key).toBe(trackKey(sp));
  });
  it("retire les champs du catalogue pour une fiche", () => {
    const [t] = upsertLibrary([], yt, ["ost"]);
    expect(toMemberTrack(t)).toEqual(yt);
  });
  it("indique quels membres utilisent chaque piste", () => {
    const use = libraryUsage([
      { id: 5, name: "Roys", extras: { characterTheme: yt, favoriteOst: [sp] } },
      { id: 14, name: "Bash", extras: { music: [yt] } },
      { id: 2, name: "Sans", extras: null },
    ]);
    expect(use.get(trackKey(yt))).toEqual([{ memberId: 5, name: "Roys", slot: "theme" }, { memberId: 14, name: "Bash", slot: "favori" }]);
    expect(use.get(trackKey(sp))).toEqual([{ memberId: 5, name: "Roys", slot: "ost" }]);
  });
});
