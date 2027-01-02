import {
  BOND_COMPOSITIONS, BOND_IDENTITIES, COMPOSITION_INFO, IDENTITY_INFO, bondFileName, bondQuery, bondResolutions, bondSize, bondTitle,
  compositionsFor, defaultComposition, isBondId, joinNames, nativeFormat, parseBondDesign, parseBondsDoc, parseFacesParam, parseGroup,
  resolveBondDesign, sinceLabel, type Bond,
} from "../lib/bonds/model";
import { bondView } from "../lib/bonds/view";

const pair: Bond = {
  id: "r-3", source: "relation", personal: true, identity: "impact", kindLabel: "Duo", name: "Dos Large", description: null,
  people: [{ id: 14, name: "Bash" }, { id: 15, name: "Oxance" }], position: 0,
};

describe("Kizuna : identités et compositions", () => {
  it("couvre les seize identités demandées, avec un nom de collection chacune", () => {
    expect(BOND_IDENTITIES).toHaveLength(16);
    expect(IDENTITY_INFO.rivals.name).toBe("Eternal Rivals");
    expect(IDENTITY_INFO.glory.personal).toBe(false);
    expect(IDENTITY_INFO.resonance.personal).toBe(false);
  });
  it("réserve les styles de couple aux couples et l'illustration aux cartes qui en ont une", () => {
    expect(compositionsFor(2, { identity: "eternal" }).filter((c) => c.startsWith("love-"))).toHaveLength(8);
    expect(compositionsFor(2, { identity: "brotherhood" }).some((c) => c.startsWith("love-"))).toBe(false);
    expect(compositionsFor(2)).not.toContain("illustration");
    expect(resolveBondDesign(pair, { illustration: "/liens/a.webp" }).composition).toBe("illustration");
    expect(resolveBondDesign(pair, { identity: "eternal" }).composition).toMatch(/^love-/);
    expect(resolveBondDesign(pair, { composition: "love-royal" }).composition).not.toBe("love-royal");
  });
  it("propose vingt et une compositions et filtre selon le nombre de membres", () => {
    expect(BOND_COMPOSITIONS).toHaveLength(21);
    expect(compositionsFor(2)).toContain("face");
    expect(compositionsFor(5)).not.toContain("face");
    for (const c of compositionsFor(3)) expect(COMPOSITION_INFO[c].max).toBeGreaterThanOrEqual(3);
  });
  it("donne une composition par défaut valide, jamais le crossover pour une distinction", () => {
    for (let seed = 0; seed < 60; seed++) {
      expect(defaultComposition("glory", 2, seed, ["a", "b"])).not.toBe("crossover");
      expect(compositionsFor(6)).toContain(defaultComposition("family", 6, seed));
    }
  });
  it("rejette une composition impossible enregistrée pour ce nombre de membres", () => {
    const trio = { ...pair, people: [...pair.people, { id: 43, name: "Kadi" }, { id: 8, name: "Mike" }, { id: 9, name: "X" }] };
    expect(resolveBondDesign(trio, { composition: "face" }).composition).not.toBe("face");
  });
});

describe("Kizuna : validation des réglages", () => {
  it("écarte les valeurs inconnues, l'écriture japonaise et les adresses non sûres", () => {
    const d = parseBondDesign({ composition: "nope", title: "こんにちは", quote: "  Ensemble  ", illustration: "javascript:alert(1)", emblem: "/liens/e.png", since: "2021-13", primary: "#ABCDEF" })!;
    expect(d.composition).toBeUndefined();
    expect(d.title).toBeUndefined();
    expect(d.quote).toBe("Ensemble");
    expect(d.illustration).toBeUndefined();
    expect(d.emblem).toBe("/liens/e.png");
    expect(d.since).toBeUndefined();
    expect(d.primary).toBe("#abcdef");
  });
  it("n'invente aucune date : le libellé n'existe que si l'admin l'a donnée", () => {
    expect(sinceLabel(undefined)).toBeNull();
    expect(sinceLabel("2021-03")).toBe("Depuis mars 2021");
    expect(sinceLabel("2020-01-01")).toBe("Depuis le 1er janvier 2020");
  });
  it("valide les identifiants de cartes", () => {
    for (const id of ["r-3", "g-trio", "a-2025-duo", "u-f:naruto", "k-14-48"]) expect(isBondId(id)).toBe(true);
    for (const id of ["zz", "r-", "k-1", "../x", "u-naruto"]) expect(isBondId(id)).toBe(false);
  });
});

describe("Kizuna : groupes (liens personnels confirmés à la main)", () => {
  const known = new Set([14, 15, 43]);
  it("refuse la publication sans l'accord de chaque membre", () => {
    const r = parseGroup({ name: "Trio", identity: "united", members: [14, 15, 43], consent: [14, 15], status: "published" }, known);
    expect(r.error).toMatch(/accord/);
    expect(parseGroup({ name: "Trio", identity: "united", members: [14, 15, 43], consent: [14, 15, 43], status: "published" }, known).group?.status).toBe("published");
  });
  it("refuse une identité calculée (affinité, univers, distinction) pour un groupe", () => {
    expect(parseGroup({ name: "Trio", identity: "resonance", members: [14, 15], consent: [], status: "draft" }, known).error).toBeTruthy();
  });
  it("ignore les membres inconnus et exige deux membres", () => {
    expect(parseGroup({ name: "Solo", identity: "united", members: [14, 999], consent: [], status: "draft" }, known).error).toBeTruthy();
  });
  it("fait retomber en brouillon un groupe publié dont un membre a disparu", () => {
    const doc = parseBondsDoc({ groups: [{ id: "trio", name: "Trio", identity: "united", members: [14, 15, 43], consent: [14, 15, 43], status: "published" }] }, new Set([14, 15]));
    expect(doc.groups[0].status).toBe("draft");
    expect(doc.groups[0].members).toEqual([14, 15]);
  });
});

describe("Kizuna : exports natifs", () => {
  it("donne les dimensions demandées en HD et en 2K", () => {
    expect(bondSize("portrait23", "hd")).toEqual([1080, 1620]);
    expect(bondSize("portrait23", "2k")).toEqual([2048, 3072]);
    expect(bondSize("portrait45", "2k")).toEqual([2048, 2560]);
    expect(bondSize("square", "2k")).toEqual([2048, 2048]);
    expect(bondSize("story", "2k")).toEqual([1440, 2560]);
    expect(bondSize("landscape", "2k")).toEqual([2560, 1440]);
    expect(bondResolutions("story")).not.toContain("uhd");
    expect(bondResolutions("portrait23")).toEqual(["hd", "2k"]);
    expect(bondSize("landscape", "uhd")).toEqual([3840, 2160]);
  });
  it("passe en paysage pour la double page et les grands groupes", () => {
    expect(nativeFormat("artbook", 2)).toBe("landscape");
    expect(nativeFormat("groupe", 8)).toBe("landscape");
    expect(nativeFormat("cote", 2)).toBe("portrait23");
  });
  it("encode et relit les portraits par membre", () => {
    const q = bondQuery("r-3", { format: "square", res: "2k", type: "png", faces: { 14: "anime", 15: "real" } });
    expect(parseFacesParam(new URLSearchParams(q).get("faces"))).toEqual({ 14: "anime", 15: "real" });
    expect(parseFacesParam("14:anime,abc:real,15:fake")).toEqual({ 14: "anime" });
  });
  it("nomme les fichiers sans caractère spécial", () => {
    expect(bondFileName(pair, { format: "square", res: "2k", type: "png", faces: {} })).toBe("kizuna-dos-large-square-2k.png");
    expect(bondFileName(pair, { format: "a4", res: "hd", type: "jpeg", faces: {} })).toMatch(/\.pdf$/);
  });
});

describe("Kizuna : vue publique", () => {
  it("titre par défaut : nom du lien, sinon les noms réunis", () => {
    expect(bondTitle(pair)).toBe("Dos Large");
    expect(bondTitle({ ...pair, name: null })).toBe("Bash & Oxance");
    expect(joinNames(["A", "B", "C"])).toBe("A, B & C");
  });
  it("une personne sans fiche n'a aucun portrait annoncé", () => {
    const award: Bond = { ...pair, id: "a-2025-drama", source: "distinction", personal: false, identity: "glory", people: [{ id: 11, name: "Kévin" }, { name: "Bebear" }] };
    const v = bondView(award, undefined, new Map([[11, { id: 11, anime: true, real: false }]]));
    expect(v.people[1]).toEqual({ id: undefined, name: "Bebear", role: undefined, anime: false, real: false });
    expect(v.music).toBeUndefined();
  });
  it("ne propose aucune musique sans choix de l'admin", () => {
    expect(bondView(pair, {}, new Map()).music).toBeUndefined();
  });
});
