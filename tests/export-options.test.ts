import { disabledReasons, exportFileName, exportQuery, formatsFor, normalizeExport, resolutionsFor, sizeOf } from "../lib/export-options";

const both = { anime: true, real: true };

describe("options du studio de téléchargement (V4)", () => {
  it("une ancienne adresse sans représentation donne la Gravure d'origine", () => {
    const o = normalizeExport({}, both);
    expect(o).toMatchObject({ kind: "carte", edition: "gravure", format: "native", res: "hd", face: "both" });
    expect(sizeOf(o)).toEqual([1080, 1350]);
  });

  it("traduit les anciens formats et l'ancienne planche", () => {
    expect(normalizeExport({ format: "wide", kind: "carte", edition: "original" }, both).format).toBe("landscape");
    expect(normalizeExport({ style: "planche" }, both).kind).toBe("planche");
    expect(normalizeExport({ hd: "1", kind: "carte", edition: "original" }, both).res).toBe("2k");
  });

  it("donne les vraies dimensions natives : 2:3, 4:5, A4", () => {
    expect(sizeOf(normalizeExport({ kind: "carte", edition: "original", res: "2k" }, both))).toEqual([2048, 3072]);
    expect(sizeOf(normalizeExport({ kind: "carte", edition: "original", res: "uhd" }, both))).toEqual([4096, 6144]);
    expect(sizeOf(normalizeExport({ kind: "planche", res: "2k" }, both))).toEqual([2048, 2560]);
    expect(sizeOf(normalizeExport({ kind: "carte", edition: "original", format: "story", res: "2k" }, both))).toEqual([1440, 2560]);
    expect(sizeOf(normalizeExport({ kind: "carte", edition: "original", format: "landscape" }, both))).toEqual([1920, 1080]);
  });

  it("réserve l'UHD aux cartes et à la fiche personnage en format natif", () => {
    expect(resolutionsFor({ kind: "carte", edition: "original", format: "native" })).toContain("uhd");
    expect(resolutionsFor({ kind: "carte", edition: "original", format: "story" })).not.toContain("uhd");
    expect(normalizeExport({ kind: "planche", res: "uhd" }, both).res).toBe("2k");
    expect(formatsFor("complete")).toEqual(["native"]);
  });

  it("n'envoie jamais une édition indisponible", () => {
    expect(normalizeExport({ kind: "carte", edition: "awards" }, { ...both, awards: false }).edition).toBe("original");
    expect(normalizeExport({ kind: "carte", edition: "anniversaire" }, { ...both, birthday: false }).edition).toBe("original");
    expect(disabledReasons(normalizeExport({ kind: "carte" }, both), { ...both, awards: false }).editions.awards).toBeTruthy();
  });

  it("limite la transparence au PNG natif de la carte", () => {
    expect(normalizeExport({ kind: "carte", edition: "original", type: "png", alpha: "1" }, both).alpha).toBe(true);
    expect(normalizeExport({ kind: "carte", edition: "gravure", type: "png", alpha: "1" }, both).alpha).toBe(false);
    expect(normalizeExport({ kind: "carte", edition: "original", type: "jpeg", alpha: "1" }, both).alpha).toBe(false);
  });

  it("ne demande jamais un portrait absent", () => {
    expect(normalizeExport({ face: "both" }, { anime: true, real: false }).face).toBe("anime");
    expect(normalizeExport({ face: "anime" }, { anime: false, real: true }).face).toBe("real");
  });

  it("construit une adresse complète et un nom de fichier lisible", () => {
    const o = normalizeExport({ kind: "carte", edition: "manga", res: "2k", face: "real", type: "png" }, both);
    expect(exportQuery(o)).toBe("kind=carte&edition=manga&format=native&res=2k&face=real&type=png");
    expect(exportFileName("lune", o)).toBe("carte-lune-manga-2k-reel.png");
    expect(exportFileName("lune", normalizeExport({ kind: "complete" }, both))).toBe("personnage-complete-lune-hd.pdf");
  });
});
