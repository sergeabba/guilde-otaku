import { type CardDesign, editionAvailability, familyFor, hasCardSettings, parseCardDesign, resolveCardDesign, withHistory } from "../lib/card/design";
import { stripRectMasks } from "../lib/og/member-art";

describe("réglages de la carte de collection", () => {
  it("ignore toute valeur invalide sans la deviner", () => {
    const d = parseCardDesign({ family: "inventee", edition: "manga", color: "rouge", intensity: 9, typo: { name: "comic-sans", size: 5 } });
    expect(d?.family).toBeUndefined();
    expect(d?.edition).toBe("manga");
    expect(d?.color).toBeUndefined();
    expect(d?.intensity).toBe(3);
    expect(d?.typo?.name).toBeUndefined();
  });

  it("garde 5 réglages précédents au plus, le plus récent d'abord", () => {
    let d: CardDesign = parseCardDesign({ family: "ninja" }) ?? {};
    for (const f of ["magique", "celeste", "urbain", "gothique", "sportif", "nature"] as const) d = withHistory(d, { family: f });
    expect(d.family).toBe("nature");
    expect(d.history).toHaveLength(5);
    expect(d.history?.[0].family).toBe("sportif");
    expect(hasCardSettings({ history: d.history })).toBe(false);
  });

  it("l'administration passe avant le thème, puis le portrait", () => {
    expect(familyFor({ id: 1, design: { family: "gothique" }, ambiance: "x" }).source).toBe("admin");
    expect(familyFor({ id: 1, portraitColor: "#1e88e5" }).source).toBe("portrait");
    expect(familyFor({ id: 1 }).source).toBe("defaut");
  });

  it("deux membres de même couleur peuvent recevoir des familles différentes", () => {
    const fams = new Set(Array.from({ length: 12 }, (_, i) => familyFor({ id: i + 1, portraitColor: "#d32f2f", portrait: `/anime/${i}.jpg` }).family));
    expect(fams.size).toBeGreaterThan(1);
  });

  it("une carte verrouillée ne dépend pas du grade : couleurs et famille figées", () => {
    const d = resolveCardDesign({ locked: true, family: "celeste", color: "#123456", secondary: "#abcdef" }, { id: 4, primary: "#ffd700", secondary: "#000000" });
    expect(d).toMatchObject({ family: "celeste", primary: "#123456", secondary: "#abcdef" });
  });

  it("les éditions spéciales exigent des données réelles", () => {
    const a = editionAvailability({ birthday: "", awardsCount: 0 });
    expect(a.awards).toBeTruthy();
    expect(a.anniversaire).toBeTruthy();
    expect(editionAvailability({ birthday: "1 mai", awardsCount: 1 }).awards).toBeNull();
  });
});

describe("rendu haute résolution", () => {
  it("retire les masques de débordement rectangulaires et leurs références", () => {
    const svg = '<svg><mask id="satori_om-id-3"><rect x="0" y="0" width="10" height="10" fill="#fff" mask="url(#satori_om-id)"/></mask><rect mask="url(#satori_om-id-3)"/><mask id="satori_mask_id-1"><circle/></mask></svg>';
    const out = stripRectMasks(svg);
    expect(out).not.toContain("satori_om-id-3");
    expect(out).toContain("satori_mask_id-1");
  });
});
