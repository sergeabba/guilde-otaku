import { parseMemberExtras } from "../lib/member-extras";
import { localSeriesLogo, portraitSeries, seriesLogoSrc } from "../lib/series-logo";
import defaults from "../data/portrait-series.json";

describe("logo de la série du portrait anime", () => {
  it("valide la série saisie dans l'admin", () => {
    expect(parseMemberExtras({ animeSeries: { title: "Bleach", tmdb: "tv:30984" } })?.animeSeries).toEqual({ title: "Bleach", tmdb: "tv:30984" });
    expect(parseMemberExtras({ animeSeries: { title: "Bleach", tmdb: "30984" } })).toBeUndefined();
    expect(parseMemberExtras({ animeSeries: { title: "ブリーチ", tmdb: "tv:30984" } })).toBeUndefined();
  });
  it("la série choisie dans l'admin passe avant la liste par défaut", () => {
    expect(portraitSeries({ id: 1 })?.title).toBe("Gintama");
    expect(portraitSeries({ id: 1, extras: { animeSeries: { title: "Bleach", tmdb: "tv:30984" } } })?.tmdb).toBe("tv:30984");
    expect(seriesLogoSrc({ id: 999_999 })).toBeNull();
    expect(seriesLogoSrc({ id: 63 })).toBe("/series-logos/tv-1429.png");
  });
  it("liste par défaut : identifiants TMDB valides, aucun titre en japonais", () => {
    for (const s of Object.values(defaults as Record<string, { title: string; tmdb: string }>)) {
      expect(s.tmdb).toMatch(/^(tv|movie):\d+$/);
      expect(s.title).not.toMatch(/[぀-ヿ一-鿿]/);
    }
  });
});

describe("logos imposés", () => {
  it("Devil May Cry : lettrage des jeux pour Lony, série choisie sinon", () => {
    expect(seriesLogoSrc({ id: 46 })).toBe("/series-logos/tv-235930.png");
    expect(seriesLogoSrc({ id: 46, extras: { animeSeries: { title: "Bleach", tmdb: "tv:30984" } } })).toBe("/series-logos/tv-30984.png");
    // Série sans copie locale : logo servi par l'API.
    expect(seriesLogoSrc({ id: 46, extras: { animeSeries: { title: "One Piece", tmdb: "tv:37854" } } })).toBe("/api/series-logo?tmdb=tv:37854");
    expect(portraitSeries({ id: 55 })?.title).toBe("Blue Lock");
  });
});

describe("associations d'origine (avant la refonte) et copies locales", () => {
  const cases: [number, string][] = [[4, "Tokyo Revengers"], [61, "Fairy Tail"], [40, "Fairy Tail"], [5, "Fullmetal Alchemist : Brotherhood"],
    [6, "Naruto Shippuden"], [1, "Gintama"], [8, "My Hero Academia"], [18, "Fullmetal Alchemist : Brotherhood"]];
  it.each(cases)("membre %i : %s", (id, title) => {
    expect(portraitSeries({ id })?.title).toBe(title);
    expect(seriesLogoSrc({ id })).toMatch(/^\/series-logos\/tv-\d+\.png$/);
  });
  it("chaque série de la liste par défaut a sa copie locale", () => {
    for (const s of Object.values(defaults as Record<string, { tmdb: string }>)) expect(localSeriesLogo(s.tmdb)).not.toBeNull();
  });
});
