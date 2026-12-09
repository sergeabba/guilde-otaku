import { exportFileName, exportQuery, normalizeExport, typesFor } from "../lib/export-options";

const both = { anime: true, real: true };

describe("options du studio de téléchargement", () => {
  it("garde l'adresse de partage d'origine pour les valeurs par défaut", () => {
    const o = normalizeExport({}, both);
    expect(o).toEqual({ kind: "carte", format: "post", face: "both", type: "jpeg" });
    expect(exportQuery(o)).toBe("");
  });

  it("accepte l'ancien nom du paysage", () => {
    expect(normalizeExport({ format: "wide" }, both).format).toBe("wall");
  });

  it("réserve le PDF à l'A4 et le propose par défaut en A4", () => {
    expect(normalizeExport({ format: "post", type: "pdf" }, both).type).toBe("jpeg");
    expect(normalizeExport({ format: "a4" }, both).type).toBe("pdf");
    expect(normalizeExport({ format: "a4", type: "png" }, both).type).toBe("png");
    expect(typesFor("story")).not.toContain("pdf");
  });

  it("ne demande jamais un portrait absent", () => {
    expect(normalizeExport({ face: "both" }, { anime: true, real: false }).face).toBe("anime");
    expect(normalizeExport({ face: "anime" }, { anime: false, real: true }).face).toBe("real");
    expect(normalizeExport({ face: "real" }, { anime: true, real: false }).face).toBe("anime");
  });

  it("ignore les valeurs inconnues", () => {
    expect(normalizeExport({ kind: "x", format: "y", face: "z", type: "gif" }, both)).toEqual({ kind: "carte", format: "post", face: "both", type: "jpeg" });
  });

  it("construit l'adresse et le nom de fichier", () => {
    const o = normalizeExport({ kind: "planche", format: "a4", face: "real" }, both);
    expect(exportQuery(o)).toBe("style=planche&format=a4&face=real");
    expect(exportQuery({ ...o, type: "jpeg" })).toBe("style=planche&format=a4&face=real&type=jpeg");
    expect(exportFileName("lune", o)).toBe("planche-otaku-lune-a4-reel.pdf");
    expect(exportFileName("lune", normalizeExport({ format: "story", type: "png" }, both))).toBe("carte-otaku-lune-story.png");
  });
});
