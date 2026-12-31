import { GENERIQUES } from "../lib/generiques";
import {
  DISCOVERY_GENERIQUES,
  discoveryMusicUrl,
} from "../lib/generiques-discovery";

describe("Catalogue musical unifié", () => {
  it("conserve les références vidéo existantes", () => {
    expect(GENERIQUES.length).toBeGreaterThanOrEqual(222);
  });

  it("ajoute 40 références uniques", () => {
    expect(DISCOVERY_GENERIQUES).toHaveLength(40);
    expect(
      new Set(DISCOVERY_GENERIQUES.map(g => g.key)).size
    ).toBe(40);
  });

  it("ajoute 20 openings et 20 endings", () => {
    expect(
      DISCOVERY_GENERIQUES.filter(g => g.kind === "OP")
    ).toHaveLength(20);

    expect(
      DISCOVERY_GENERIQUES.filter(g => g.kind === "ED")
    ).toHaveLength(20);
  });

  it("possède une époque et un lien musical valides", () => {
    for (const g of DISCOVERY_GENERIQUES) {
      expect(g.year).toBeGreaterThan(1980);
      expect(g.series).toBeTruthy();
      expect(g.artist).toBeTruthy();
      expect(discoveryMusicUrl(g)).toMatch(
        /^https:\/\/music\.youtube\.com\/search\?q=/
      );
    }
  });
});
