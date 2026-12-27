import { voiceLinkMatches } from "../lib/awards/voice-link";

const path = "awards-voices/exemple.m4a";

describe("Diffusion publique des notes vocales", () => {
  it("accepte un chemin encode", () => {
    expect(
      voiceLinkMatches(
        "/api/awards/voice?path=awards-voices%2Fexemple.m4a&cat=42",
        path
      )
    ).toBe(true);
  });

  it("accepte un chemin non encode", () => {
    expect(
      voiceLinkMatches(
        "/api/awards/voice?path=awards-voices/exemple.m4a&cat=42",
        path
      )
    ).toBe(true);
  });

  it("refuse un autre fichier", () => {
    expect(
      voiceLinkMatches(
        "/api/awards/voice?path=awards-voices%2Fautre.m4a",
        path
      )
    ).toBe(false);
  });

  it("refuse les correspondances partielles", () => {
    expect(
      voiceLinkMatches(
        "/api/awards/voice?path=awards-voices%2Fexemple.m4a.bak",
        path
      )
    ).toBe(false);
  });

  it("refuse une autre route", () => {
    expect(
      voiceLinkMatches(
        "/api/other?path=awards-voices%2Fexemple.m4a",
        path
      )
    ).toBe(false);
  });

  it("refuse les parametres ambigus", () => {
    expect(
      voiceLinkMatches(
        "/api/awards/voice?path=awards-voices%2Fexemple.m4a&path=autre",
        path
      )
    ).toBe(false);
  });

  it("refuse une URL absente", () => {
    expect(voiceLinkMatches(null, path)).toBe(false);
  });
});
